import { describe, it, expect } from "vitest";
import {
  conflictSubjectInputSchema,
  createConflictCheckSchema,
  reviewConflictCheckSchema,
  cancelConflictCheckSchema,
  listConflictChecksQuerySchema,
} from "@/domain/validation/conflict-schemas";

// Documentos válidos para testes com algoritmos oficiais (Módulo 11)
const VALID_CPF = "52998224725";
const INVALID_CPF = "52998224726";
const VALID_CNPJ = "11222333000181";
const INVALID_CNPJ = "11222333000182";

describe("Testes Unitários: Schemas Zod do Módulo de Conflito de Interesses", () => {
  describe("conflictSubjectInputSchema", () => {
    it("deve aceitar subject Pessoa Física válido com CPF, email e telefone", () => {
      const result = conflictSubjectInputSchema.safeParse({
        role: "prospective_client",
        personType: "individual",
        name: "Mariana Ribeiro",
        document: VALID_CPF,
        documentType: "cpf",
        email: "mariana@exemplo.com.br",
        phone: "11988887777",
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.email).toBe("mariana@exemplo.com.br");
        expect(result.data.phone).toBe("11988887777");
      }
    });

    it("deve aceitar subject Pessoa Jurídica válido com CNPJ", () => {
      const result = conflictSubjectInputSchema.safeParse({
        role: "opposing_party",
        personType: "legal_entity",
        name: "Agropecuária Sul Ltda",
        document: VALID_CNPJ,
        documentType: "cnpj",
      });

      expect(result.success).toBe(true);
    });

    it("deve aceitar subject sem documento (ambos nulos/ausentes)", () => {
      const result = conflictSubjectInputSchema.safeParse({
        role: "related_party",
        personType: "individual",
        name: "Carlos Alberto",
      });

      expect(result.success).toBe(true);
    });

    it("deve rejeitar subject com documento mas sem documentType", () => {
      const result = conflictSubjectInputSchema.safeParse({
        role: "prospective_client",
        personType: "individual",
        name: "Mariana Ribeiro",
        document: VALID_CPF,
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.path.includes("documentType"))).toBe(true);
      }
    });

    it("deve rejeitar subject com documentType mas sem documento", () => {
      const result = conflictSubjectInputSchema.safeParse({
        role: "prospective_client",
        personType: "individual",
        name: "Mariana Ribeiro",
        documentType: "cpf",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.path.includes("document"))).toBe(true);
      }
    });

    it("deve rejeitar Pessoa Física com documentType 'cnpj'", () => {
      const result = conflictSubjectInputSchema.safeParse({
        role: "prospective_client",
        personType: "individual",
        name: "Mariana Ribeiro",
        document: VALID_CNPJ,
        documentType: "cnpj",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.path.includes("documentType"))).toBe(true);
      }
    });

    it("deve rejeitar Pessoa Jurídica com documentType 'cpf'", () => {
      const result = conflictSubjectInputSchema.safeParse({
        role: "opposing_party",
        personType: "legal_entity",
        name: "Empresa XPTO",
        document: VALID_CPF,
        documentType: "cpf",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.path.includes("documentType"))).toBe(true);
      }
    });

    it("deve rejeitar CPF com dígitos verificadores inválidos", () => {
      const result = conflictSubjectInputSchema.safeParse({
        role: "prospective_client",
        personType: "individual",
        name: "Mariana Ribeiro",
        document: INVALID_CPF,
        documentType: "cpf",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.path.includes("document"))).toBe(true);
      }
    });

    it("deve rejeitar CNPJ com dígitos verificadores inválidos", () => {
      const result = conflictSubjectInputSchema.safeParse({
        role: "opposing_party",
        personType: "legal_entity",
        name: "Empresa XPTO",
        document: INVALID_CNPJ,
        documentType: "cnpj",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.path.includes("document"))).toBe(true);
      }
    });

    it("deve rejeitar e-mail com formato inválido", () => {
      const result = conflictSubjectInputSchema.safeParse({
        role: "prospective_client",
        personType: "individual",
        name: "Mariana Ribeiro",
        email: "email-invalido-sem-arroba",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.path.includes("email"))).toBe(true);
      }
    });
  });

  describe("createConflictCheckSchema", () => {
    it("deve aceitar criação válida com descrição e subjects", () => {
      const result = createConflictCheckSchema.safeParse({
        matterDescription: "Consulta sobre compra e venda de imóvel rural",
        subjects: [
          {
            role: "prospective_client",
            personType: "individual",
            name: "João Silva",
            document: VALID_CPF,
            documentType: "cpf",
          },
        ],
      });

      expect(result.success).toBe(true);
    });

    it("deve rejeitar criação sem subjects", () => {
      const result = createConflictCheckSchema.safeParse({
        matterDescription: "Consulta sobre compra e venda",
        subjects: [],
      });

      expect(result.success).toBe(false);
    });

    it("deve rejeitar criação com descrição muito curta", () => {
      const result = createConflictCheckSchema.safeParse({
        matterDescription: "Oi",
        subjects: [
          {
            role: "prospective_client",
            personType: "individual",
            name: "João Silva",
          },
        ],
      });

      expect(result.success).toBe(false);
    });
  });

  describe("reviewConflictCheckSchema", () => {
    it("deve aceitar parecer válido com conclusões neutras suportadas (cleared, conflict_confirmed, cleared_with_reservations)", () => {
      const validConclusions = [
        "cleared",
        "conflict_confirmed",
        "cleared_with_reservations",
      ];

      for (const conclusion of validConclusions) {
        const result = reviewConflictCheckSchema.safeParse({
          runNumber: 1,
          conclusion,
          notes: "Homônimo confirmado. Não há vínculo com clientes anteriores.",
        });
        expect(result.success).toBe(true);
      }
    });

    it("deve rejeitar parecer com runNumber inválido ou menor que 1", () => {
      const result = reviewConflictCheckSchema.safeParse({
        runNumber: 0,
        conclusion: "cleared",
        notes: "Parecer válido.",
      });

      expect(result.success).toBe(false);
    });

    it("deve rejeitar conclusões antigas ou termos jurídicos específicos (waiver, no_conflict_identified, etc.)", () => {
      const rejectedConclusions = [
        "no_conflict_identified",
        "potential_conflict_requires_action",
        "clear_conflict_blocked",
        "cleared_with_waiver",
        "waiver",
        "impedimento_bloqueado",
      ];

      for (const conclusion of rejectedConclusions) {
        const result = reviewConflictCheckSchema.safeParse({
          runNumber: 1,
          conclusion,
          notes: "Parecer válido com fundamentação fática suficiente.",
        });
        expect(result.success).toBe(false);
      }
    });

    it("deve rejeitar parecer sem notas ou notas muito curtas", () => {
      const result = reviewConflictCheckSchema.safeParse({
        runNumber: 1,
        conclusion: "cleared",
        notes: "Ok",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("cancelConflictCheckSchema", () => {
    it("deve aceitar cancelamento com justificativa", () => {
      const result = cancelConflictCheckSchema.safeParse({
        reason: "Cliente desistiu da consulta antes da reunião.",
      });

      expect(result.success).toBe(true);
    });

    it("deve rejeitar cancelamento sem justificativa ou muito curta", () => {
      const result = cancelConflictCheckSchema.safeParse({
        reason: "",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("listConflictChecksQuerySchema", () => {
    it("deve aceitar filtros de status válidos de workflow (incluindo reviewed)", () => {
      const validStatuses = ["draft", "executing", "pending_review", "reviewed", "cancelled"];
      for (const status of validStatuses) {
        const result = listConflictChecksQuerySchema.safeParse({ status });
        expect(result.success).toBe(true);
      }
    });

    it("deve rejeitar status técnicos de execução no filtro de check", () => {
      expect(listConflictChecksQuerySchema.safeParse({ status: "running" }).success).toBe(false);
      expect(listConflictChecksQuerySchema.safeParse({ status: "completed" }).success).toBe(false);
      expect(listConflictChecksQuerySchema.safeParse({ status: "failed" }).success).toBe(false);
    });
  });
});
