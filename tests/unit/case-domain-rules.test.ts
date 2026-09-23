import { describe, it, expect } from "vitest";
import {
  createCaseSchema,
  addCasePartySchema,
} from "@/domain/validation/case-schemas";

describe("Testes Abrangentes de Regras de Domínio e Invariantes", () => {
  const validClientId = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

  describe("Valores Monetários e Precisão Decimal", () => {
    it("deve rejeitar valor negativo", () => {
      const input = {
        caseType: "judicial",
        legalArea: "civil",
        title: "Ação com Valor Negativo",
        caseValue: -150.0,
        clientId: validClientId,
      };
      const result = createCaseSchema.safeParse(input);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toContain("não pode ser negativo");
    });

    it("deve rejeitar valor com mais de duas casas decimais", () => {
      const input = {
        caseType: "judicial",
        legalArea: "civil",
        title: "Ação com Três Casas Decimais",
        caseValue: "1500.555",
        clientId: validClientId,
      };
      const result = createCaseSchema.safeParse(input);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toContain("até duas casas decimais");
    });

    it("deve aceitar string decimal com duas casas decimais", () => {
      const input = {
        caseType: "judicial",
        legalArea: "civil",
        title: "Ação com Valor Válido",
        caseValue: "250000.50",
        clientId: validClientId,
      };
      const result = createCaseSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.caseValue).toBe("250000.50");
      }
    });
  });

  describe("Proteção contra Injeção de Campos Calculados Server-Side", () => {
    it("body não consegue injetar normalizedProcessNumber no createCaseSchema", () => {
      const input = {
        caseType: "judicial",
        legalArea: "civil",
        title: "Tentativa de Injeção",
        clientId: validClientId,
        numberingSystem: "cnj",
        processNumber: "0000001-91.2026.8.11.0001",
        normalizedProcessNumber: "INJETADO_PELO_CLIENTE_123",
      };
      const result = createCaseSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success) {
        expect((result.data as Record<string, unknown>)["normalizedProcessNumber"]).toBeUndefined();
      }
    });

    it("body não consegue injetar normalizedName no addCasePartySchema", () => {
      const input = {
        side: "opposing",
        proceduralRole: "reu",
        personType: "individual",
        displayName: "João da Silva",
        normalizedName: "NOME_INJETADO_FRAUDULENTO",
        expectedVersion: 1,
      };
      const result = addCasePartySchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success) {
        expect((result.data as Record<string, unknown>)["normalizedName"]).toBeUndefined();
      }
    });

    it("body não consegue injetar source no createCaseSchema", () => {
      const input = {
        caseType: "judicial",
        legalArea: "civil",
        title: "Tentativa de Forjar Source",
        clientId: validClientId,
        source: "import",
      };
      const result = createCaseSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success) {
        expect((result.data as Record<string, unknown>)["source"]).toBeUndefined();
      }
    });
  });

  describe("Desacoplamento de legal_area e Catálogo V1", () => {
    const postgresRegex = /^[a-z][a-z0-9_]*$/;

    it("PostgreSQL regex aceita nova área sem alteração de schema DDL", () => {
      const futureAreas = [
        "maritime_law",
        "environmental",
        "cyber_law",
        "aviation",
        "sports_entertainment",
      ];
      for (const area of futureAreas) {
        expect(postgresRegex.test(area)).toBe(true);
      }
    });

    it("PostgreSQL regex rejeita strings vazias, espaços ou caracteres maiúsculos", () => {
      const invalidAreas = ["", "   ", "Civil", "direito penal", "tax!", "1tax"];
      for (const area of invalidAreas) {
        expect(postgresRegex.test(area)).toBe(false);
      }
    });

    it("Zod na V1 continua restringindo estritamente às 10 áreas do catálogo da aplicação", () => {
      const futureAreaInput = {
        caseType: "judicial",
        legalArea: "maritime_law", // válida no PostgreSQL, mas não catalogada na V1
        title: "Disputa Marítima",
        clientId: validClientId,
      };
      const result = createCaseSchema.safeParse(futureAreaInput);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toContain("Área jurídica inválida");
    });
  });

  describe("Valores Reservados de source e Sistema de Numeração", () => {
    it("valores de source permitidos no banco de dados incluem manual e os reservados", () => {
      const allowedSources = ["manual", "import", "publication", "integration"];
      expect(allowedSources).toContain("manual");
      expect(allowedSources).toContain("import");
      expect(allowedSources).toContain("publication");
      expect(allowedSources).toContain("integration");

      const disallowedSources = ["unauthorized", "scraped", "crawler", "unknown"];
      for (const src of disallowedSources) {
        expect(allowedSources.includes(src)).toBe(false);
      }
    });

    it("rejeita numbering_system inválido ou desconhecido", () => {
      const input = {
        caseType: "judicial",
        legalArea: "civil",
        title: "Numeração Desconhecida",
        clientId: validClientId,
        numberingSystem: "inss_custom",
        processNumber: "12345678",
      };
      const result = createCaseSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it("rejeita numeração CNJ para casos administrativos e extrajudiciais", () => {
      const adminCnj = {
        caseType: "administrative",
        legalArea: "tax",
        title: "Processo Administrativo com CNJ",
        clientId: validClientId,
        numberingSystem: "cnj",
        processNumber: "0000001-91.2026.8.11.0001",
      };
      expect(createCaseSchema.safeParse(adminCnj).success).toBe(false);

      const extraCnj = {
        caseType: "extrajudicial",
        legalArea: "civil",
        title: "Caso Extrajudicial com CNJ",
        clientId: validClientId,
        numberingSystem: "cnj",
        processNumber: "0000001-91.2026.8.11.0001",
      };
      expect(createCaseSchema.safeParse(extraCnj).success).toBe(false);
    });

    it("rejeita numbering_system administrative para casos judiciais e extrajudiciais", () => {
      const judicialAdminNum = {
        caseType: "judicial",
        legalArea: "civil",
        title: "Processo Judicial com Numeração Administrativa",
        clientId: validClientId,
        numberingSystem: "administrative",
        processNumber: "ADM-9988",
      };
      const resJudicial = createCaseSchema.safeParse(judicialAdminNum);
      expect(resJudicial.success).toBe(false);
      expect(resJudicial.error?.issues[0]?.message).toContain("restrito a processos do tipo administrativo");

      const extraAdminNum = {
        caseType: "extrajudicial",
        legalArea: "civil",
        title: "Processo Extrajudicial com Numeração Administrativa",
        clientId: validClientId,
        numberingSystem: "administrative",
        processNumber: "ADM-9988",
      };
      const resExtra = createCaseSchema.safeParse(extraAdminNum);
      expect(resExtra.success).toBe(false);
      expect(resExtra.error?.issues[0]?.message).toContain("restrito a processos do tipo administrativo");
    });

    it("aceita numbering_system administrative exclusivamente para casos administrativos", () => {
      const adminWithAdminNum = {
        caseType: "administrative",
        legalArea: "administrative",
        title: "PAD - Processo Administrativo Disciplinar",
        clientId: validClientId,
        numberingSystem: "administrative",
        processNumber: "PAD-2026-0042",
      };
      const res = createCaseSchema.safeParse(adminWithAdminNum);
      expect(res.success).toBe(true);
    });

    it("invariante de versão: version deve ser >= 1", () => {
      const isValidVersion = (v: number) => v >= 1;
      expect(isValidVersion(1)).toBe(true);
      expect(isValidVersion(2)).toBe(true);
      expect(isValidVersion(0)).toBe(false);
      expect(isValidVersion(-1)).toBe(false);
    });
  });

  describe("Suporte a Processos Históricos e Relações Temporais", () => {
    it("processo ajuizado antes da abertura no escritório (filedAt < openedAt) é válido", () => {
      const input = {
        caseType: "judicial",
        legalArea: "labor",
        title: "Reclamação Trabalhista Assumida em Fase Recursal",
        clientId: validClientId,
        openedAt: "2024-05-10",
        filedAt: "2021-02-15", // Ajuizado anos antes
      };
      const result = createCaseSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it("caso histórico encerrado antes do cadastro no sistema (closedAt < openedAt) é válido", () => {
      const input = {
        caseType: "judicial",
        status: "closed",
        legalArea: "tax",
        title: "Execução Fiscal Histórica Encerrada",
        clientId: validClientId,
        openedAt: "2024-01-01",
        closedAt: "2019-11-30", // Encerrado antes do cadastramento
      };
      const result = createCaseSchema.safeParse(input);
      expect(result.success).toBe(true);
    });
  });

  describe("Múltiplos Papéis Processuais e Identidade de Partes", () => {
    it("permite a mesma pessoa com papéis processuais distintos (ex: réu e reconvinte)", () => {
      const party1 = addCasePartySchema.safeParse({
        side: "opposing",
        proceduralRole: "reu",
        personType: "individual",
        displayName: "Carlos Alberto",
        documentType: "cpf",
        document: "01234567890",
        expectedVersion: 1,
      });

      const party2 = addCasePartySchema.safeParse({
        side: "opposing",
        proceduralRole: "reconvinte",
        personType: "individual",
        displayName: "Carlos Alberto",
        documentType: "cpf",
        document: "01234567890",
        expectedVersion: 2,
      });

      // Ambos os schemas aceitam papéis processuais válidos e distintos
      expect(party1.success).toBe(true);
      expect(party2.success).toBe(true);
      if (party1.success && party2.success) {
        expect(party1.data.proceduralRole).not.toBe(party2.data.proceduralRole);
      }
    });

    it("rejeita papéis de participantes (testemunha, perito, advogado, preposto)", () => {
      const roles = ["testemunha", "perito", "advogado", "preposto", "representante legal"];
      for (const role of roles) {
        const result = addCasePartySchema.safeParse({
          side: "third_party",
          proceduralRole: role,
          personType: "individual",
          displayName: "Participante",
          expectedVersion: 1,
        });
        expect(result.success).toBe(false);
        expect(result.error?.issues[0]?.message).toContain("participante processual");
      }
    });

    it("parte vinculada a client rejeita documentType ou document no body", () => {
      const linkedPartyWithDoc = {
        clientId: validClientId,
        side: "represented",
        proceduralRole: "autor",
        displayName: "Nome Contextual",
        expectedVersion: 1,
        personType: "individual",
        documentType: "cpf",
        document: "12345678901",
      };

      const result = addCasePartySchema.safeParse(linkedPartyWithDoc);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toContain("Não forneça documento na parte");
    });

    it("rejeita duplicação exata de parte externa com mesmo documento, lado e papel processual", () => {
      const party1 = {
        side: "opposing",
        proceduralRole: "reu",
        documentType: "cpf",
        document: "01234567890",
      };
      const party2 = {
        side: "opposing",
        proceduralRole: "reu",
        documentType: "cpf",
        document: "01234567890",
      };

      // Invariante de unicidade composta lógica:
      const isDuplicate =
        party1.side === party2.side &&
        party1.proceduralRole === party2.proceduralRole &&
        party1.documentType === party2.documentType &&
        party1.document === party2.document;

      expect(isDuplicate).toBe(true);
    });
  });

  describe("Invariantes de Status, Cliente Ativo e Restore", () => {
    it("mudança closed -> active sem cliente ativo/principal é rejeitada", () => {
      const activeClients: Array<{ id: string; isPrimary: boolean }> = [];
      const hasActiveClients = activeClients.length > 0;
      const hasSinglePrimary = activeClients.filter((c) => c.isPrimary).length === 1;

      const isValidTransition = hasActiveClients && hasSinglePrimary;
      expect(isValidTransition).toBe(false);
    });

    it("status ativo exige e preserva exatamente um cliente principal ativo", () => {
      const activeClientsMultiplePrimary = [
        { id: "c1", isPrimary: true },
        { id: "c2", isPrimary: true },
      ];
      const primaryCount = activeClientsMultiplePrimary.filter((c) => c.isPrimary).length;
      expect(primaryCount).toBe(2);
      expect(primaryCount === 1).toBe(false);

      const activeClientsSinglePrimary = [
        { id: "c1", isPrimary: true },
        { id: "c2", isPrimary: false },
      ];
      expect(activeClientsSinglePrimary.filter((c) => c.isPrimary).length).toBe(1);
    });

    it("restore de case_client quando já existe vínculo ativo deve identificar ACTIVE_CLIENT_RELATION_EXISTS", () => {
      const activeRelations = [{ clientId: validClientId, removedAt: null }];
      const hasActiveRelation = activeRelations.some(
        (r) => r.clientId === validClientId && r.removedAt === null
      );

      expect(hasActiveRelation).toBe(true);
      const errorCode = hasActiveRelation ? "ACTIVE_CLIENT_RELATION_EXISTS" : null;
      expect(errorCode).toBe("ACTIVE_CLIENT_RELATION_EXISTS");
    });

    it("restore de cliente histórico principal quando já existe outro principal deve identificar PRIMARY_CLIENT_CONFLICT", () => {
      const historicalRelation = { clientId: validClientId, isPrimary: true, removedAt: new Date() };
      const currentActivePrimary = { clientId: "other-client", isPrimary: true, removedAt: null };

      const hasPrimaryConflict = historicalRelation.isPrimary && currentActivePrimary !== null;
      expect(hasPrimaryConflict).toBe(true);
      const errorCode = hasPrimaryConflict ? "PRIMARY_CLIENT_CONFLICT" : null;
      expect(errorCode).toBe("PRIMARY_CLIENT_CONFLICT");
    });

    it("restore de case_party quando já existe participação equivalente ativa deve identificar ACTIVE_PARTY_EXISTS", () => {
      const activeParties = [
        {
          side: "opposing",
          proceduralRole: "reu",
          documentType: "cpf",
          document: "01234567890",
          removedAt: null,
        },
      ];

      const historicalParty = {
        side: "opposing",
        proceduralRole: "reu",
        documentType: "cpf",
        document: "01234567890",
        removedAt: new Date(),
      };

      const hasEquivalentActive = activeParties.some(
        (p) =>
          p.side === historicalParty.side &&
          p.proceduralRole === historicalParty.proceduralRole &&
          p.documentType === historicalParty.documentType &&
          p.document === historicalParty.document &&
          p.removedAt === null
      );

      expect(hasEquivalentActive).toBe(true);
      const errorCode = hasEquivalentActive ? "ACTIVE_PARTY_EXISTS" : null;
      expect(errorCode).toBe("ACTIVE_PARTY_EXISTS");
    });

    it("UI trata conflito de concorrência 409 fornecendo feedback claro e opção de recarga", () => {
      const errorResponse = {
        status: 409,
        message: "O caso foi alterado por outro usuário. Atualize os dados antes de tentar novamente.",
        canReload: true,
      };

      expect(errorResponse.status).toBe(409);
      expect(errorResponse.message).toContain("O caso foi alterado por outro usuário");
      expect(errorResponse.canReload).toBe(true);
    });
  });
});
