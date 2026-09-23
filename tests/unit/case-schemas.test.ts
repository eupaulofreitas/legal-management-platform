import { describe, it, expect } from "vitest";
import {
  createCaseSchema,
  addCasePartySchema,
  removeCaseClientSchema,
  removeCasePartySchema,
} from "@/domain/validation/case-schemas";

describe("Schemas de Validação de Casos e Processos Jurídicos", () => {
  const validClientId = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
  const validCnj = "0000001-91.2026.8.11.0001";

  describe("createCaseSchema", () => {
    it("deve aceitar processo judicial com CNJ válido e cliente principal", () => {
      const input = {
        caseType: "judicial",
        status: "active",
        phase: "knowledge",
        legalArea: "civil",
        title: "Ação de Cobrança c/c Danos Materiais",
        numberingSystem: "cnj",
        processNumber: validCnj,
        authorityName: "TJSP",
        authorityUnit: "12ª Vara Cível Central",
        district: "São Paulo",
        state: "SP",
        city: "São Paulo",
        caseValue: "50000.00",
        clientId: validClientId,
        clientRole: "represented",
      };

      const result = createCaseSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.currency).toBe("BRL");
        expect(result.data.courtSecrecy).toBe(false);
        expect(result.data.accessClassification).toBe("standard");
      }
    });

    it("deve permitir processo ajuizado antes da abertura do dossiê no escritório (filed_at < opened_at)", () => {
      const input = {
        caseType: "judicial",
        legalArea: "civil",
        title: "Ação em Fase Recursal",
        numberingSystem: "cnj",
        processNumber: validCnj,
        clientId: validClientId,
        openedAt: "2026-03-01",
        filedAt: "2024-05-10", // Ajuizado 2 anos antes de contratar o escritório
      };

      const result = createCaseSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it("deve permitir caso histórico encerrado antes do cadastro no escritório (closed_at < opened_at)", () => {
      const input = {
        caseType: "judicial",
        status: "closed",
        legalArea: "civil",
        title: "Processo Histórico Baixado",
        numberingSystem: "cnj",
        processNumber: validCnj,
        clientId: validClientId,
        openedAt: "2026-03-01",
        closedAt: "2025-11-20", // Encerrado no passado para guarda de acervo
      };

      const result = createCaseSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it("deve exigir presença simétrica entre processNumber e numberingSystem", () => {
      // Caso 1: Forneceu número mas omitiu sistema de numeração
      const withoutSystem = {
        caseType: "judicial",
        legalArea: "civil",
        title: "Processo Sem Sistema",
        processNumber: "123456",
        clientId: validClientId,
      };
      const res1 = createCaseSchema.safeParse(withoutSystem);
      expect(res1.success).toBe(false);
      expect(res1.error?.issues[0]?.path).toContain("numberingSystem");

      // Caso 2: Forneceu sistema mas omitiu número
      const withoutNumber = {
        caseType: "judicial",
        legalArea: "civil",
        title: "Processo Sem Número",
        numberingSystem: "cnj",
        clientId: validClientId,
      };
      const res2 = createCaseSchema.safeParse(withoutNumber);
      expect(res2.success).toBe(false);
      expect(res2.error?.issues[0]?.path).toContain("processNumber");
    });

    it("deve rejeitar numeração CNJ em casos administrativos", () => {
      const input = {
        caseType: "administrative",
        legalArea: "tax",
        title: "Auto de Infração",
        numberingSystem: "cnj",
        processNumber: validCnj,
        clientId: validClientId,
      };

      const result = createCaseSchema.safeParse(input);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toContain("não podem utilizar numeração CNJ");
    });

    it("deve rejeitar CNJ corrompido em processo judicial", () => {
      const input = {
        caseType: "judicial",
        legalArea: "civil",
        title: "Ação com CNJ Corrompido",
        numberingSystem: "cnj",
        processNumber: "0000001-92.2026.8.11.0001", // DV corrompido
        clientId: validClientId,
      };

      const result = createCaseSchema.safeParse(input);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toContain("CNJ inválido");
    });

    it("deve aceitar área jurídica previdenciária (social_security)", () => {
      const input = {
        caseType: "administrative",
        legalArea: "social_security",
        title: "Concessão de Aposentadoria Especial",
        clientId: validClientId,
      };

      const result = createCaseSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it("deve preservar a precisão decimal de caseValue sem conversão intermediária float", () => {
      const input = {
        caseType: "judicial",
        legalArea: "civil",
        title: "Cobrança Exata",
        caseValue: "1234567.89",
        clientId: validClientId,
      };

      const result = createCaseSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.caseValue).toBe("1234567.89");
      }
    });
  });

  describe("Validação de Partes (case_parties)", () => {
    it("deve rejeitar participante processual que não é parte (testemunha, perito, advogado)", () => {
      const input = {
        side: "third_party",
        proceduralRole: "testemunha",
        personType: "individual",
        displayName: "Testemunha da Silva",
        expectedVersion: 1,
      };

      const result = addCasePartySchema.safeParse(input);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toContain("refere-se a participante processual");
    });

    it("deve rejeitar parte vinculada a cliente que tenta duplicar CPF/CNPJ", () => {
      const input = {
        clientId: validClientId,
        side: "represented",
        proceduralRole: "autor",
        personType: "individual",
        displayName: "Cliente Representado",
        documentType: "cpf",
        document: "12345678909",
        expectedVersion: 1,
      };

      const result = addCasePartySchema.safeParse(input);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toContain("derivam o documento do cadastro mestre");
    });

    it("deve rejeitar parte externa PF com documento de CNPJ", () => {
      const input = {
        side: "opposing",
        proceduralRole: "reu",
        personType: "individual",
        displayName: "Pessoa Física com CNPJ",
        documentType: "cnpj",
        document: "12345678000195",
        expectedVersion: 1,
      };

      const result = addCasePartySchema.safeParse(input);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toContain("aceita apenas documento do tipo CPF");
    });

    it("deve rejeitar parte externa PJ com documento de CPF", () => {
      const input = {
        side: "opposing",
        proceduralRole: "reclamada",
        personType: "legal_entity",
        displayName: "Empresa com CPF",
        documentType: "cpf",
        document: "12345678909",
        expectedVersion: 1,
      };

      const result = addCasePartySchema.safeParse(input);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toContain("aceita apenas documento do tipo CNPJ");
    });
  });

  describe("Schemas de Soft Removal e Bloqueio Concorrente", () => {
    it("removeCaseClientSchema deve exigir justificativa não vazia e expectedVersion", () => {
      const valid = { reason: "Substituição de representação", expectedVersion: 3 };
      expect(removeCaseClientSchema.safeParse(valid).success).toBe(true);

      const emptyReason = { reason: "   ", expectedVersion: 3 };
      expect(removeCaseClientSchema.safeParse(emptyReason).success).toBe(false);

      const noVersion = { reason: "Motivo legítimo" };
      expect(removeCaseClientSchema.safeParse(noVersion).success).toBe(false);
    });

    it("removeCasePartySchema deve exigir justificativa e expectedVersion", () => {
      const valid = { reason: "Homologada desistência quanto ao co-réu", expectedVersion: 2 };
      expect(removeCasePartySchema.safeParse(valid).success).toBe(true);
    });
  });
});
