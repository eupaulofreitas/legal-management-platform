import { describe, it, expect } from "vitest";
import {
  validateCnjProcessNumber,
  formatCnjProcessNumber,
  normalizeProcessNumber,
} from "@/domain/validation/document-validators";

describe("Validador e Formatador de Processos CNJ (Módulo 97 Base 10 - Resolução CNJ nº 65/2008)", () => {
  // Vetores sintéticos pré-calculados de forma independente (sem uso da própria função para gerar o valor esperado)
  const VALID_VECTOR_1 = "0000001-91.2026.8.11.0001";
  const VALID_VECTOR_2 = "1234567-52.2025.5.23.0022";

  it("deve validar com sucesso vetores CNJ sintéticos independentes pré-calculados", () => {
    expect(validateCnjProcessNumber(VALID_VECTOR_1)).toBe(true);
    expect(validateCnjProcessNumber(VALID_VECTOR_2)).toBe(true);
  });

  it("deve aceitar vetores válidos com ou sem máscara de pontuação", () => {
    const digitsOnly1 = "00000019120268110001";
    const digitsOnly2 = "12345675220255230022";

    expect(validateCnjProcessNumber(digitsOnly1)).toBe(true);
    expect(validateCnjProcessNumber(digitsOnly2)).toBe(true);
  });

  it("deve rejeitar corrupção em um dos dígitos do Dígito Verificador (DV)", () => {
    // DV alterado de 91 para 92 no vetor 1
    const corruptedDv1 = "0000001-92.2026.8.11.0001";
    // DV alterado de 52 para 53 no vetor 2
    const corruptedDv2 = "1234567-53.2025.5.23.0022";

    expect(validateCnjProcessNumber(corruptedDv1)).toBe(false);
    expect(validateCnjProcessNumber(corruptedDv2)).toBe(false);
  });

  it("deve rejeitar corrupção no ano da distribuição judicial", () => {
    // Ano alterado de 2026 para 2025 no vetor 1 mantendo o DV
    const corruptedYear = "0000001-91.2025.8.11.0001";
    expect(validateCnjProcessNumber(corruptedYear)).toBe(false);
  });

  it("deve rejeitar corrupção no tribunal ou unidade judiciária", () => {
    // Tribunal/Região alterada de 23 para 24 no vetor 2 mantendo o DV
    const corruptedTr = "1234567-52.2025.5.24.0022";
    expect(validateCnjProcessNumber(corruptedTr)).toBe(false);

    // Unidade de origem alterada de 0001 para 0002 no vetor 1 mantendo o DV
    const corruptedOrigin = "0000001-91.2026.8.11.0002";
    expect(validateCnjProcessNumber(corruptedOrigin)).toBe(false);
  });

  it("deve rejeitar números com comprimento diferente de 20 dígitos", () => {
    expect(validateCnjProcessNumber("0000001-91.2026.8.11.000")).toBe(false); // 19 dígitos
    expect(validateCnjProcessNumber("1234567-52.2025.5.23.002")).toBe(false); // 19 dígitos vetor 2
    expect(validateCnjProcessNumber("0000001-91.2026.8.11.00001")).toBe(false); // 21 dígitos
    expect(validateCnjProcessNumber("12345")).toBe(false);
  });

  it("deve rejeitar entradas nulas, vazias ou indefinidas", () => {
    expect(validateCnjProcessNumber("")).toBe(false);
    expect(validateCnjProcessNumber(null)).toBe(false);
    expect(validateCnjProcessNumber(undefined)).toBe(false);
  });

  it("deve formatar número CNJ normalizado de 20 dígitos para máscara oficial", () => {
    const rawDigits = "00000019120268110001";
    expect(formatCnjProcessNumber(rawDigits)).toBe(VALID_VECTOR_1);
  });

  it("deve normalizar números administrativos removendo caracteres especiais", () => {
    expect(normalizeProcessNumber("10166.720123/2023-45")).toBe("10166720123202345");
    expect(normalizeProcessNumber("PROCESSO-ADM-99.A/2024")).toBe("PROCESSOADM99A2024");
    expect(normalizeProcessNumber(null)).toBe("");
  });
});
