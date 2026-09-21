import { describe, it, expect } from "vitest";
import {
  validateCpf,
  validateCnpj,
  normalizeDigits,
  normalizePhone,
  normalizeEmail,
  normalizePostalCode,
} from "@/domain/validation/document-validators";

describe("Validadores de Documentos e Normalizadores", () => {
  describe("Validação de CPF", () => {
    it("deve validar CPFs válidos com e sem máscara", () => {
      // CPFs com dígitos verificadores matematicamente válidos
      const validCpf1 = "52998224725";
      const validCpf2 = "111.444.777-35";

      expect(validateCpf(validCpf1)).toBe(true);
      expect(validateCpf(validCpf2)).toBe(true);
    });

    it("deve rejeitar sequências de dígitos repetidos conhecidas", () => {
      const repetitiveCpfs = [
        "00000000000",
        "11111111111",
        "22222222222",
        "33333333333",
        "44444444444",
        "55555555555",
        "66666666666",
        "77777777777",
        "88888888888",
        "99999999999",
      ];

      for (const cpf of repetitiveCpfs) {
        expect(validateCpf(cpf)).toBe(false);
      }
    });

    it("deve rejeitar CPFs com comprimento diferente de 11 dígitos ou caracteres inválidos", () => {
      expect(validateCpf("1234567890")).toBe(false);
      expect(validateCpf("123456789012")).toBe(false);
      expect(validateCpf("")).toBe(false);
      expect(validateCpf(null)).toBe(false);
    });

    it("deve rejeitar CPFs com dígitos verificadores incorretos", () => {
      expect(validateCpf("52998224720")).toBe(false);
      expect(validateCpf("11144477739")).toBe(false);
    });
  });

  describe("Validação de CNPJ", () => {
    it("deve validar CNPJs válidos com e sem máscara", () => {
      const validCnpj1 = "11444777000161";
      const validCnpj2 = "11.444.777/0001-61";
      const validCnpj3 = "00.000.000/0001-91";

      expect(validateCnpj(validCnpj1)).toBe(true);
      expect(validateCnpj(validCnpj2)).toBe(true);
      expect(validateCnpj(validCnpj3)).toBe(true);
    });

    it("deve rejeitar sequências de dígitos repetidos conhecidas", () => {
      expect(validateCnpj("00000000000000")).toBe(false);
      expect(validateCnpj("11111111111111")).toBe(false);
    });

    it("deve rejeitar CNPJs com comprimento inválido ou nulos", () => {
      expect(validateCnpj("1144477700016")).toBe(false);
      expect(validateCnpj("1144477700016199")).toBe(false);
      expect(validateCnpj("")).toBe(false);
      expect(validateCnpj(null)).toBe(false);
    });

    it("deve rejeitar CNPJs com dígitos verificadores incorretos", () => {
      expect(validateCnpj("11444777000162")).toBe(false);
      expect(validateCnpj("00000000000192")).toBe(false);
    });
  });

  describe("Normalizadores", () => {
    it("normalizeDigits deve extrair apenas dígitos numéricos", () => {
      expect(normalizeDigits("123.456.789-00")).toBe("12345678900");
      expect(normalizeDigits("(11) 98765-4321")).toBe("11987654321");
      expect(normalizeDigits(null)).toBe("");
    });

    it("normalizeEmail deve remover espaços e converter para minúsculas", () => {
      expect(normalizeEmail("  User.Test@Example.COM  ")).toBe("user.test@example.com");
      expect(normalizeEmail("")).toBe("");
    });

    it("normalizePhone deve sanitizar número", () => {
      expect(normalizePhone("+55 (11) 98765-4321")).toBe("5511987654321");
    });

    it("normalizePostalCode deve extrair 8 dígitos do CEP", () => {
      expect(normalizePostalCode("01310-100")).toBe("01310100");
    });
  });
});
