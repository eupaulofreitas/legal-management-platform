import { describe, it, expect } from "vitest";
import {
  createClientSchema,
  patchClientSchema,
  listClientsQuerySchema,
} from "@/domain/validation/client-schemas";

describe("Schemas Zod de Clientes", () => {
  describe("createClientSchema", () => {
    it("deve validar Pessoa Física completa com dados válidos", () => {
      const input = {
        personType: "individual" as const,
        status: "active" as const,
        name: "Carlos Alberto da Silva",
        cpf: "52998224725",
        birthDate: "1985-06-15",
        notes: "Cliente indicado por parceiro",
        contacts: [
          {
            type: "email" as const,
            value: "carlos@example.com",
            label: "Pessoal",
            isPrimary: true,
          },
          {
            type: "phone" as const,
            value: "11987654321",
            isPrimary: true,
          },
        ],
        addresses: [
          {
            postalCode: "01310-100",
            street: "Avenida Paulista",
            number: "1000",
            complement: "Apto 42",
            neighborhood: "Bela Vista",
            city: "São Paulo",
            state: "SP",
            type: "residential" as const,
            isPrimary: true,
          },
        ],
      };

      const result = createClientSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it("deve validar Pessoa Jurídica completa com dados válidos", () => {
      const input = {
        personType: "legal_entity" as const,
        status: "prospect" as const,
        companyName: "Tecnologia e Consultoria Jurídica LTDA",
        tradeName: "Tech Legal",
        cnpj: "11.444.777/0001-61",
        contacts: [
          {
            type: "email" as const,
            value: "contato@techlegal.com.br",
            isPrimary: true,
          },
        ],
      };

      const result = createClientSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.cnpj).toBe("11444777000161");
      }
    });

    it("deve rejeitar Pessoa Física que tente informar dados de Pessoa Jurídica", () => {
      const input = {
        personType: "individual" as const,
        name: "Carlos Silva",
        companyName: "Empresa Incompatível",
      };

      const result = createClientSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it("deve rejeitar Pessoa Jurídica que tente informar CPF", () => {
      const input = {
        personType: "legal_entity" as const,
        companyName: "Empresa XPTO LTDA",
        cpf: "52998224725",
      };

      const result = createClientSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it("deve rejeitar mais de um contato principal para o mesmo tipo", () => {
      const input = {
        personType: "individual" as const,
        name: "Carlos Silva",
        contacts: [
          { type: "email" as const, value: "carlos1@example.com", isPrimary: true },
          { type: "email" as const, value: "carlos2@example.com", isPrimary: true },
        ],
      };

      const result = createClientSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it("deve rejeitar mais de um endereço principal no cadastro", () => {
      const input = {
        personType: "individual" as const,
        name: "Carlos Silva",
        addresses: [
          {
            postalCode: "01310100",
            street: "Rua A",
            number: "10",
            neighborhood: "Centro",
            city: "SP",
            state: "SP",
            isPrimary: true,
          },
          {
            postalCode: "01310200",
            street: "Rua B",
            number: "20",
            neighborhood: "Centro",
            city: "SP",
            state: "SP",
            isPrimary: true,
          },
        ],
      };

      const result = createClientSchema.safeParse(input);
      expect(result.success).toBe(false);
    });
  });

  describe("patchClientSchema", () => {
    it("deve aceitar atualização parcial de notas e status", () => {
      const input = {
        status: "former" as const,
        notes: "Contrato encerrado amigavelmente",
      };

      const result = patchClientSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it("deve rejeitar tipo de contato whatsapp descontinuado da V1", () => {
      const input = {
        contacts: [
          { type: "whatsapp" as unknown as "email", value: "11987654321", isPrimary: true },
        ],
      };

      const result = patchClientSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it("deve rejeitar UF brasileira inválida quando country for BR", () => {
      const input = {
        addresses: [
          {
            postalCode: "01310100",
            street: "Av Paulista",
            number: "100",
            neighborhood: "Bela Vista",
            city: "São Paulo",
            state: "ZZ",
            country: "BR",
            isPrimary: true,
          },
        ],
      };

      const result = patchClientSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it("deve validar endereço BR com CEP válido de 8 dígitos", () => {
      const input = {
        addresses: [
          {
            postalCode: "01310-100", // máscara será normalizada para 01310100
            street: "Avenida Paulista",
            number: "1000",
            neighborhood: "Bela Vista",
            city: "São Paulo",
            state: "SP",
            country: "BR",
            isPrimary: true,
          },
        ],
      };

      const result = patchClientSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success && result.data.addresses) {
        expect(result.data.addresses[0]?.postalCode).toBe("01310100");
      }
    });

    it("deve rejeitar endereço BR com CEP inválido (tamanho diferente de 8 dígitos ou ausente)", () => {
      const inputIncomplete = {
        addresses: [
          {
            postalCode: "12345",
            street: "Av Paulista",
            number: "100",
            neighborhood: "Bela Vista",
            city: "São Paulo",
            state: "SP",
            country: "BR",
            isPrimary: true,
          },
        ],
      };

      const inputMissing = {
        addresses: [
          {
            street: "Av Paulista",
            number: "100",
            neighborhood: "Bela Vista",
            city: "São Paulo",
            state: "SP",
            country: "BR",
            isPrimary: true,
          },
        ],
      };

      expect(patchClientSchema.safeParse(inputIncomplete).success).toBe(false);
      expect(patchClientSchema.safeParse(inputMissing).success).toBe(false);
    });

    it("deve aceitar endereço internacional com postal code de 5 dígitos", () => {
      const input = {
        addresses: [
          {
            postalCode: "90210",
            street: "Rodeo Drive",
            number: "200",
            neighborhood: "Beverly Hills",
            city: "Los Angeles",
            state: "CA",
            country: "US",
            isPrimary: true,
          },
        ],
      };

      const result = patchClientSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success && result.data.addresses) {
        expect(result.data.addresses[0]?.postalCode).toBe("90210");
      }
    });

    it("deve aceitar endereço internacional com postal code alfanumérico", () => {
      const input = {
        addresses: [
          {
            postalCode: "SW1A 1AA",
            street: "Buckingham Palace",
            number: "1",
            neighborhood: "Westminster",
            city: "London",
            state: "England",
            country: "GB",
            isPrimary: true,
          },
        ],
      };

      const result = patchClientSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success && result.data.addresses) {
        expect(result.data.addresses[0]?.postalCode).toBe("SW1A 1AA");
      }
    });

    it("deve aceitar endereço internacional sem postal code (null ou omitido)", () => {
      const inputNull = {
        addresses: [
          {
            postalCode: null,
            street: "Rue Principale",
            number: "10",
            neighborhood: "Centre",
            city: "Yaoundé",
            state: "Centre",
            country: "CM",
            isPrimary: true,
          },
        ],
      };

      const inputOmitted = {
        addresses: [
          {
            street: "Avenida Central",
            number: "50",
            neighborhood: "Norte",
            city: "Colônia",
            state: "Colonia",
            country: "UY",
            isPrimary: true,
          },
        ],
      };

      const resNull = patchClientSchema.safeParse(inputNull);
      const resOmitted = patchClientSchema.safeParse(inputOmitted);

      expect(resNull.success).toBe(true);
      expect(resOmitted.success).toBe(true);
      if (resNull.success && resNull.data.addresses) {
        expect(resNull.data.addresses[0]?.postalCode).toBeNull();
      }
      if (resOmitted.success && resOmitted.data.addresses) {
        expect(resOmitted.data.addresses[0]?.postalCode).toBeNull();
      }
    });

    it("deve rejeitar endereço BR sem state (UF obrigatória)", () => {
      const input = {
        addresses: [
          {
            postalCode: "01310100",
            street: "Avenida Paulista",
            number: "1000",
            neighborhood: "Bela Vista",
            city: "São Paulo",
            country: "BR",
            isPrimary: true,
          },
        ],
      };

      const result = patchClientSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it("deve aceitar endereço BR com UF válida", () => {
      const input = {
        addresses: [
          {
            postalCode: "01310-100",
            street: "Avenida Paulista",
            number: "1000",
            neighborhood: "Bela Vista",
            city: "São Paulo",
            state: "SP",
            country: "BR",
            isPrimary: true,
          },
        ],
      };

      const result = patchClientSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success && result.data.addresses) {
        expect(result.data.addresses[0]?.state).toBe("SP");
      }
    });

    it("deve aceitar endereço internacional sem state", () => {
      const inputNull = {
        addresses: [
          {
            postalCode: "10001",
            street: "5th Avenue",
            number: "350",
            neighborhood: "Midtown",
            city: "New York",
            state: null,
            country: "US",
            isPrimary: true,
          },
        ],
      };

      const inputOmitted = {
        addresses: [
          {
            postalCode: "75008",
            street: "Champs-Élysées",
            number: "10",
            neighborhood: "8th Arrondissement",
            city: "Paris",
            country: "FR",
            isPrimary: true,
          },
        ],
      };

      const resNull = patchClientSchema.safeParse(inputNull);
      const resOmitted = patchClientSchema.safeParse(inputOmitted);

      expect(resNull.success).toBe(true);
      expect(resOmitted.success).toBe(true);
      if (resNull.success && resNull.data.addresses) {
        expect(resNull.data.addresses[0]?.state).toBeNull();
      }
      if (resOmitted.success && resOmitted.data.addresses) {
        expect(resOmitted.data.addresses[0]?.state).toBeNull();
      }
    });

    it("deve aceitar endereço internacional com estado/província", () => {
      const input = {
        addresses: [
          {
            postalCode: "90210",
            street: "Rodeo Drive",
            number: "200",
            neighborhood: "Beverly Hills",
            city: "Los Angeles",
            state: "California",
            country: "US",
            isPrimary: true,
          },
        ],
      };

      const result = patchClientSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success && result.data.addresses) {
        expect(result.data.addresses[0]?.state).toBe("California");
      }
    });
  });

  describe("listClientsQuerySchema", () => {
    it("deve aplicar valores padrão de paginação", () => {
      const result = listClientsQuerySchema.parse({});
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.includeArchived).toBe(false);
    });

    it("deve parsear parâmetros passados por query string", () => {
      const result = listClientsQuerySchema.parse({
        page: "2",
        limit: "50",
        q: "Carlos",
        type: "individual",
        status: "active",
        includeArchived: "true",
      });

      expect(result.page).toBe(2);
      expect(result.limit).toBe(50);
      expect(result.q).toBe("Carlos");
      expect(result.type).toBe("individual");
      expect(result.status).toBe("active");
      expect(result.includeArchived).toBe(true);
    });
  });
});
