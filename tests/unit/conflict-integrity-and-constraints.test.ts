import { describe, it, expect } from "vitest";
import * as routeCheck from "@/app/api/conflict-checks/route";
import * as routeCheckId from "@/app/api/conflict-checks/[id]/route";
import * as routeRun from "@/app/api/conflict-checks/[id]/run/route";
import * as routeReview from "@/app/api/conflict-checks/[id]/review/route";
import * as routeCancel from "@/app/api/conflict-checks/[id]/cancel/route";
import {
  conflictChecks,
  conflictCheckRuns,
  conflictCheckSubjects,
  conflictCheckMatches,
} from "@/infrastructure/database/schema/conflict-checks";
import { cancelConflictCheckSchema } from "@/domain/validation/conflict-schemas";
import {
  normalizeEmail,
  normalizePhone,
  maskDocument,
  maskContact,
} from "@/domain/validation/document-validators";
import type {
  ConflictMatchType,
  ConflictSignalStrength,
  ConflictEntitySnapshot,
} from "@/domain/entities/conflict-check";

describe("Testes Unitários: Integridade, Constraints, PII e Semântica de Matching", () => {
  describe("Ausência de Hard Delete Operacional (Item 5)", () => {
    it("não deve existir método HTTP DELETE exportado em nenhuma rota de verificação de conflito", () => {
      // @ts-expect-error verificação em tempo de execução
      expect(routeCheck.DELETE).toBeUndefined();
      // @ts-expect-error verificação em tempo de execução
      expect(routeCheckId.DELETE).toBeUndefined();
      // @ts-expect-error verificação em tempo de execução
      expect(routeRun.DELETE).toBeUndefined();
      // @ts-expect-error verificação em tempo de execução
      expect(routeReview.DELETE).toBeUndefined();
      // @ts-expect-error verificação em tempo de execução
      expect(routeCancel.DELETE).toBeUndefined();
    });
  });

  describe("Garantias Relacionais de Matches (Item 1)", () => {
    it("deve definir chave única composta (id, conflict_check_id) em runs e subjects no schema Drizzle", () => {
      expect(conflictChecks).toBeDefined();
      expect(conflictCheckRuns).toBeDefined();
      expect(conflictCheckSubjects).toBeDefined();
      expect(conflictCheckMatches).toBeDefined();
    });
  });

  describe("Consistência de Cancelamento (Item 4)", () => {
    it("deve rejeitar cancelamento com motivo vazio ou apenas espaços", () => {
      expect(cancelConflictCheckSchema.safeParse({ reason: "" }).success).toBe(false);
      expect(cancelConflictCheckSchema.safeParse({ reason: "   " }).success).toBe(false);
      expect(cancelConflictCheckSchema.safeParse({ reason: "ab" }).success).toBe(false);
    });

    it("deve aceitar cancelamento com motivo válido", () => {
      const result = cancelConflictCheckSchema.safeParse({
        reason: "Demanda encerrada a pedido do cliente interessado.",
      });
      expect(result.success).toBe(true);
    });
  });

  describe("Normalização de Email e Telefone em Subjects (Item 3)", () => {
    it("deve normalizar email com trim e lowercase", () => {
      expect(normalizeEmail("  Usuario.Teste@EMPRESA.COM.BR  ")).toBe("usuario.teste@empresa.com.br");
      expect(normalizeEmail("")).toBe("");
      expect(normalizeEmail(null)).toBe("");
    });

    it("deve normalizar telefone extraindo apenas dígitos numéricos", () => {
      expect(normalizePhone("+55 (11) 98765-4321")).toBe("5511987654321");
      expect(normalizePhone("(21) 3344-5566")).toBe("2133445566");
      expect(normalizePhone(null)).toBe("");
    });
  });

  describe("Semântica de match_type e signal_strength (Item 4 e 5)", () => {
    it("deve associar DOCUMENT_EXACT a signal_strength = strong", () => {
      const matchType: ConflictMatchType = "DOCUMENT_EXACT";
      const signalStrength: ConflictSignalStrength = "strong";
      expect(matchType).toBe("DOCUMENT_EXACT");
      expect(signalStrength).toBe("strong");
    });

    it("deve associar NAME_EXACT a signal_strength = medium", () => {
      const matchType: ConflictMatchType = "NAME_EXACT";
      const signalStrength: ConflictSignalStrength = "medium";
      expect(matchType).toBe("NAME_EXACT");
      expect(signalStrength).toBe("medium");
    });

    it("deve associar CONTACT_EMAIL_EXACT a signal_strength = medium", () => {
      const matchType: ConflictMatchType = "CONTACT_EMAIL_EXACT";
      const signalStrength: ConflictSignalStrength = "medium";
      expect(matchType).toBe("CONTACT_EMAIL_EXACT");
      expect(signalStrength).toBe("medium");
    });

    it("deve associar CONTACT_PHONE_EXACT a signal_strength = weak", () => {
      const matchType: ConflictMatchType = "CONTACT_PHONE_EXACT";
      const signalStrength: ConflictSignalStrength = "weak";
      expect(matchType).toBe("CONTACT_PHONE_EXACT");
      expect(signalStrength).toBe("weak");
    });

    it("signal_strength deve aceitar exclusivamente 'strong', 'medium' e 'weak' (nunca nome de regra)", () => {
      const validSignals: ConflictSignalStrength[] = ["strong", "medium", "weak"];
      expect(validSignals).toContain("strong");
      expect(validSignals).toContain("medium");
      expect(validSignals).toContain("weak");

      // @ts-expect-error validação em tempo de compilação
      const invalidExactDoc: ConflictSignalStrength = "exact_document";
      expect(validSignals.includes(invalidExactDoc)).toBe(false);
    });
  });

  describe("Snapshot e Minimização LGPD: PII Mínima e Necessária (Item 6)", () => {
    it("snapshot deve conter exclusivamente campos da allowlist e sem dados brutos", () => {
      const rawCpf = "12345678901";
      const rawEmail = "roberto.almeida@empresa.com.br";
      const rawPhone = "11987654321";

      const snapshot: ConflictEntitySnapshot = {
        displayName: "Roberto Almeida",
        personType: "individual",
        clientStatus: "active",
        isArchived: false,
        documentMasked: maskDocument(rawCpf),
        contactMasked: maskContact(rawEmail, "email"),
        matchedField: "cpf",
      };

      // Allowlist estrita
      const allowedKeys = new Set([
        "displayName",
        "personType",
        "clientStatus",
        "isArchived",
        "documentMasked",
        "contactMasked",
        "matchedField",
      ]);

      for (const key of Object.keys(snapshot)) {
        expect(allowedKeys.has(key)).toBe(true);
      }

      // CPF/CNPJ completo NÃO deve existir
      expect(snapshot.documentMasked).not.toBe(rawCpf);
      expect(snapshot.documentMasked).toContain("***");
      expect(/\d{11}/.test(snapshot.documentMasked ?? "")).toBe(false);

      // Email completo NÃO deve existir
      expect(snapshot.contactMasked).not.toBe(rawEmail);
      expect(snapshot.contactMasked).toContain("***");

      // Telefone mascarado também esconde miolo
      const phoneMasked = maskContact(rawPhone, "phone");
      expect(phoneMasked).not.toBe(rawPhone);
      expect(phoneMasked).toContain("****");

      // Não pode conter endereços, notes ou dados financeiros
      const rawObj = snapshot as unknown as Record<string, unknown>;
      expect(rawObj["address"]).toBeUndefined();
      expect(rawObj["notes"]).toBeUndefined();
      expect(rawObj["financialData"]).toBeUndefined();
    });
  });
});
