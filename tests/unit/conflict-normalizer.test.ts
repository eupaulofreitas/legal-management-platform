import { describe, it, expect } from "vitest";
import {
  normalizeSearchName,
  maskDocument,
  maskContact,
} from "@/domain/validation/document-validators";

describe("Testes Unitários: Normalizadores e Mascaramento de Conflito de Interesses", () => {
  describe("normalizeSearchName", () => {
    it("deve remover acentos e diacríticos Unicode (NFD)", () => {
      expect(normalizeSearchName("José da Conceição")).toBe("jose da conceicao");
      expect(normalizeSearchName("Ágata Álvares de Araújo")).toBe("agata alvares de araujo");
    });

    it("deve converter para minúsculas", () => {
      expect(normalizeSearchName("SILVA E SANTOS ADVOGADOS")).toBe("silva e santos advogados");
    });

    it("deve substituir caracteres especiais e pontuação por espaços", () => {
      expect(normalizeSearchName("Agrícola São Bento S/A.")).toBe("agricola sao bento s a");
      expect(normalizeSearchName("Empresa & Cia - Ltda.")).toBe("empresa cia ltda");
    });

    it("deve colapsar múltiplos espaços consecutivos e aplicar trim", () => {
      expect(normalizeSearchName("   Banco   do    Brasil   S.A.   ")).toBe("banco do brasil s a");
    });

    it("deve retornar string vazia para entradas nulas ou indefinidas", () => {
      expect(normalizeSearchName(null)).toBe("");
      expect(normalizeSearchName(undefined)).toBe("");
      expect(normalizeSearchName("")).toBe("");
    });
  });

  describe("maskDocument", () => {
    it("deve mascarar CPF com padrão 123.***.***-01", () => {
      expect(maskDocument("12345678901")).toBe("123.***.***-01");
      expect(maskDocument("123.456.789-01")).toBe("123.***.***-01");
    });

    it("deve mascarar CNPJ com padrão 12.***.***/0001-95", () => {
      expect(maskDocument("12345678000195")).toBe("12.***.***/0001-95");
      expect(maskDocument("12.345.678/0001-95")).toBe("12.***.***/0001-95");
    });

    it("deve retornar string vazia ou genérica para valores nulos ou vazios", () => {
      expect(maskDocument(null)).toBe("");
      expect(maskDocument("")).toBe("");
    });
  });

  describe("maskContact", () => {
    it("deve mascarar e-mail mantendo a primeira letra e o domínio", () => {
      expect(maskContact("contato@empresa.com.br", "email")).toBe("c***@empresa.com.br");
      expect(maskContact("mariana.ribeiro@gmail.com")).toBe("m***@gmail.com");
    });

    it("deve mascarar telefone preservando DDD e últimos 4 dígitos", () => {
      expect(maskContact("11988887777", "phone")).toBe("(11) ****-7777");
      expect(maskContact("(21) 2233-4455", "phone")).toBe("(21) ****-4455");
    });

    it("deve retornar string vazia para entradas nulas", () => {
      expect(maskContact(null)).toBe("");
      expect(maskContact("")).toBe("");
    });
  });
});
