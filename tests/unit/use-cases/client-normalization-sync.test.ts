import { describe, it, expect } from "vitest";
import { normalizeSearchName } from "@/domain/validation/document-validators";

describe("Testes Unitários: Sincronização e Consistência de Normalização de Clientes", () => {
  it("deve gerar a mesma representação normalizada para nomes de clientes e subjects", () => {
    const clientRawName = "  João da Silva & Cia. Ltda  ";
    const subjectRawName = "joao da silva cia ltda";

    const normalizedClient = normalizeSearchName(clientRawName);
    const normalizedSubject = normalizeSearchName(subjectRawName);

    expect(normalizedClient).toBe("joao da silva cia ltda");
    expect(normalizedSubject).toBe("joao da silva cia ltda");
    expect(normalizedClient).toBe(normalizedSubject);
  });

  it("deve tratar razão social e nome fantasia de forma idêntica", () => {
    const companyName = "Empresa Agrícola Santa Fé S/A";
    const tradeName = "Santa Fé Alimentos";

    expect(normalizeSearchName(companyName)).toBe("empresa agricola santa fe s a");
    expect(normalizeSearchName(tradeName)).toBe("santa fe alimentos");
  });
});
