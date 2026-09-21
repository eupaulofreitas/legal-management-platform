import { z } from "zod";
import {
  validateCpf,
  validateCnpj,
  normalizeDigits,
  normalizePhone,
  normalizeEmail,
  normalizePostalCode,
} from "./document-validators";

export const contactTypeSchema = z.enum(["email", "phone", "mobile"]);

export const addressTypeSchema = z.enum(["residential", "commercial", "billing", "correspondence"]);

export const clientStatusSchema = z.enum(["prospect", "active", "former"]);

export const personTypeSchema = z.enum(["individual", "legal_entity"]);

export const BRAZILIAN_STATES = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA",
  "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN",
  "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

/**
 * Schema de criação de contato.
 */
export const contactInputSchema = z.object({
  id: z.string().uuid().optional(),
  type: contactTypeSchema,
  value: z.string().min(1, "Valor do contato é obrigatório"),
  label: z.string().max(50).optional().nullable(),
  isPrimary: z.boolean().default(false),
}).refine(
  (data) => {
    if (data.type === "email") {
      const email = normalizeEmail(data.value);
      return z.string().email().safeParse(email).success;
    }
    if (["phone", "mobile"].includes(data.type)) {
      const digits = normalizePhone(data.value);
      return digits.length >= 10 && digits.length <= 13;
    }
    return true;
  },
  {
    message: "Formato de contato inválido para o tipo especificado",
    path: ["value"],
  }
);

/**
 * Schema de criação de endereço.
 */
export const addressInputSchema = z
  .object({
    id: z.string().uuid().optional(),
    postalCode: z
      .string()
      .max(20, "Código postal deve ter no máximo 20 caracteres")
      .optional()
      .nullable(),
    street: z.string().min(1, "Logradouro é obrigatório").max(255),
    number: z.string().min(1, "Número é obrigatório").max(50),
    complement: z.string().max(100).optional().nullable(),
    neighborhood: z.string().min(1, "Bairro é obrigatório").max(100),
    city: z.string().min(1, "Cidade é obrigatória").max(100),
    state: z
      .string()
      .max(50, "Estado/Província deve ter no máximo 50 caracteres")
      .optional()
      .nullable(),
    country: z.string().max(50).default("BR"),
    type: addressTypeSchema.default("commercial"),
    isPrimary: z.boolean().default(false),
  })
  .transform((data) => {
    if (data.country === "BR") {
      return {
        ...data,
        postalCode: data.postalCode ? normalizePostalCode(data.postalCode) : data.postalCode,
        state: data.state ? data.state.trim().toUpperCase() : null,
      };
    }
    return {
      ...data,
      postalCode: data.postalCode ? data.postalCode.trim() : null,
      state: data.state ? data.state.trim() : null,
    };
  })
  .superRefine((data, ctx) => {
    if (data.country === "BR") {
      // 1. Regra para Brasil
      if (!data.postalCode || data.postalCode.length !== 8 || !/^[0-9]{8}$/.test(data.postalCode)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "CEP brasileiro deve conter exatamente 8 dígitos numéricos",
          path: ["postalCode"],
        });
      }

      if (!data.state || !(BRAZILIAN_STATES as readonly string[]).includes(data.state)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "UF é obrigatória para endereço brasileiro e deve ser uma das 27 UFs oficiais.",
          path: ["state"],
        });
      }
    } else {
      // 2. Regra para outros países
      if (data.postalCode !== null && data.postalCode !== undefined) {
        if (data.postalCode.length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Código postal internacional não pode ser vazio quando informado",
            path: ["postalCode"],
          });
        } else if (/[\x00-\x1F\x7F]/.test(data.postalCode)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Código postal internacional contém caracteres de controle inválidos",
            path: ["postalCode"],
          });
        }
      }

      if (data.state !== null && data.state !== undefined) {
        if (data.state.length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Estado/província internacional não pode ser vazio quando informado",
            path: ["state"],
          });
        } else if (/[\x00-\x1F\x7F]/.test(data.state)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Estado/província internacional contém caracteres de controle inválidos",
            path: ["state"],
          });
        }
      }
    }
  });

/**
 * Schema de criação de cliente com validação discriminada para PF e PJ.
 */
export const createClientSchema = z
  .object({
    personType: personTypeSchema,
    status: clientStatusSchema.default("prospect"),

    // Pessoa Física
    name: z.string().max(255).optional().nullable(),
    cpf: z
      .string()
      .optional()
      .nullable()
      .transform((val) => (val ? normalizeDigits(val) : null)),
    birthDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Data deve estar no formato YYYY-MM-DD")
      .optional()
      .nullable(),

    // Pessoa Jurídica
    companyName: z.string().max(255).optional().nullable(),
    tradeName: z.string().max(255).optional().nullable(),
    cnpj: z
      .string()
      .optional()
      .nullable()
      .transform((val) => (val ? normalizeDigits(val) : null)),

    notes: z.string().optional().nullable(),
    contacts: z.array(contactInputSchema).optional().default([]),
    addresses: z.array(addressInputSchema).optional().default([]),
  })
  .superRefine((data, ctx) => {
    if (data.personType === "individual") {
      if (!data.name || data.name.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Nome completo é obrigatório para Pessoa Física",
          path: ["name"],
        });
      }
      if (data.companyName || data.tradeName || data.cnpj) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Pessoa Física não pode conter Razão Social, Nome Fantasia ou CNPJ",
          path: ["personType"],
        });
      }
      if (data.cpf && !validateCpf(data.cpf)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "CPF inválido",
          path: ["cpf"],
        });
      }
    } else if (data.personType === "legal_entity") {
      if (!data.companyName || data.companyName.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Razão Social é obrigatória para Pessoa Jurídica",
          path: ["companyName"],
        });
      }
      if (data.name || data.birthDate || data.cpf) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Pessoa Jurídica não pode conter Nome Completo, Data de Nascimento ou CPF",
          path: ["personType"],
        });
      }
      if (data.cnpj && !validateCnpj(data.cnpj)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "CNPJ inválido",
          path: ["cnpj"],
        });
      }
    }

    // Validação de regra: no máximo um contato principal por tipo
    if (data.contacts && data.contacts.length > 0) {
      const primaryCountsByType = new Map<string, number>();
      for (const contact of data.contacts) {
        if (contact.isPrimary) {
          const current = primaryCountsByType.get(contact.type) ?? 0;
          if (current >= 1) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Apenas um contato principal é permitido para o tipo '${contact.type}'`,
              path: ["contacts"],
            });
            break;
          }
          primaryCountsByType.set(contact.type, current + 1);
        }
      }
    }

    // Validação de regra: no máximo um endereço principal no total
    if (data.addresses && data.addresses.length > 0) {
      let primaryAddresses = 0;
      for (const address of data.addresses) {
        if (address.isPrimary) {
          primaryAddresses++;
          if (primaryAddresses > 1) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "Apenas um endereço principal é permitido para o cliente",
              path: ["addresses"],
            });
            break;
          }
        }
      }
    }
  });

export type CreateClientInput = z.infer<typeof createClientSchema>;

/**
 * Schema de atualização parcial (PATCH) com allowlist estrita.
 */
export const patchClientSchema = z
  .object({
    status: clientStatusSchema.optional(),
    name: z.string().max(255).optional().nullable(),
    cpf: z
      .string()
      .optional()
      .nullable()
      .transform((val) => (val ? normalizeDigits(val) : val)),
    birthDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Data deve estar no formato YYYY-MM-DD")
      .optional()
      .nullable(),
    companyName: z.string().max(255).optional().nullable(),
    tradeName: z.string().max(255).optional().nullable(),
    cnpj: z
      .string()
      .optional()
      .nullable()
      .transform((val) => (val ? normalizeDigits(val) : val)),
    notes: z.string().optional().nullable(),
    contacts: z.array(contactInputSchema).optional(),
    addresses: z.array(addressInputSchema).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.cpf && !validateCpf(data.cpf)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "CPF inválido",
        path: ["cpf"],
      });
    }
    if (data.cnpj && !validateCnpj(data.cnpj)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "CNPJ inválido",
        path: ["cnpj"],
      });
    }

    // Validação de contatos se fornecido
    if (data.contacts) {
      const primaryCountsByType = new Map<string, number>();
      for (const contact of data.contacts) {
        if (contact.isPrimary) {
          const current = primaryCountsByType.get(contact.type) ?? 0;
          if (current >= 1) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Apenas um contato principal é permitido para o tipo '${contact.type}'`,
              path: ["contacts"],
            });
            break;
          }
          primaryCountsByType.set(contact.type, current + 1);
        }
      }
    }

    // Validação de endereços se fornecido
    if (data.addresses) {
      let primaryAddresses = 0;
      for (const address of data.addresses) {
        if (address.isPrimary) {
          primaryAddresses++;
          if (primaryAddresses > 1) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "Apenas um endereço principal é permitido para o cliente",
              path: ["addresses"],
            });
            break;
          }
        }
      }
    }
  });

export type PatchClientInput = z.infer<typeof patchClientSchema>;

/**
 * Schema para parâmetros de listagem e busca.
 */
export const listClientsQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  q: z.string().trim().optional(),
  type: personTypeSchema.optional(),
  status: clientStatusSchema.optional(),
  includeArchived: z
    .enum(["true", "false", "1", "0"])
    .optional()
    .transform((val) => val === "true" || val === "1"),
});

export type ListClientsQuery = z.infer<typeof listClientsQuerySchema>;

/**
 * Schema para arquivamento com motivo opcional.
 */
export const archiveClientSchema = z.object({
  reason: z.string().max(500).optional(),
});
