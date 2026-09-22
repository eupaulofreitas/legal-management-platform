import { z } from "zod";
import {
  validateCpf,
  validateCnpj,
  normalizeDigits,
} from "./document-validators";

export const conflictSubjectRoleSchema = z.enum([
  "prospective_client",
  "opposing_party",
  "related_party",
  "other",
]);

export const conflictPersonTypeSchema = z.enum(["individual", "legal_entity"]);

export const conflictSubjectInputSchema = z
  .object({
    role: conflictSubjectRoleSchema,
    personType: conflictPersonTypeSchema,
    name: z.string().trim().min(2, "Nome deve ter pelo menos 2 caracteres.").max(255),
    document: z.string().trim().optional().nullable(),
    documentType: z.enum(["cpf", "cnpj"]).optional().nullable(),
    email: z
      .string()
      .trim()
      .email("E-mail com formato inválido.")
      .max(255)
      .optional()
      .nullable(),
    phone: z.string().trim().max(50).optional().nullable(),
    clientId: z.string().uuid("ID de cliente inválido.").optional().nullable(),
    notes: z.string().trim().max(1000).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    const cleanDoc = normalizeDigits(data.document);
    const hasDoc = cleanDoc.length > 0;
    const hasType = !!data.documentType;

    // 1. Se informou documento, exige documentType e vice-versa
    if (hasDoc && !hasType) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["documentType"],
        message: "Tipo de documento obrigatório quando documento é informado.",
      });
    }
    if (!hasDoc && hasType) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["document"],
        message: "Documento obrigatório quando tipo de documento é informado.",
      });
    }

    // 2. Regras de Pessoa Física (individual)
    if (data.personType === "individual" && hasDoc) {
      if (data.documentType !== "cpf") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["documentType"],
          message: "Pessoa física exige tipo de documento 'cpf'.",
        });
      }
      if (cleanDoc.length !== 11) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["document"],
          message: "CPF deve conter exatamente 11 dígitos.",
        });
      } else if (!validateCpf(cleanDoc)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["document"],
          message: "CPF inválido.",
        });
      }
    }

    // 3. Regras de Pessoa Jurídica (legal_entity)
    if (data.personType === "legal_entity" && hasDoc) {
      if (data.documentType !== "cnpj") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["documentType"],
          message: "Pessoa jurídica exige tipo de documento 'cnpj'.",
        });
      }
      if (cleanDoc.length !== 14) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["document"],
          message: "CNPJ deve conter exatamente 14 dígitos.",
        });
      } else if (!validateCnpj(cleanDoc)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["document"],
          message: "CNPJ inválido.",
        });
      }
    }
  });

export type ConflictSubjectInput = z.infer<typeof conflictSubjectInputSchema>;

export const createConflictCheckSchema = z.object({
  matterDescription: z
    .string()
    .trim()
    .min(3, "Descrição do assunto deve ter pelo menos 3 caracteres.")
    .max(2000, "Descrição do assunto não pode exceder 2000 caracteres."),
  subjects: z
    .array(conflictSubjectInputSchema)
    .min(1, "A verificação deve conter pelo menos uma parte envolvida.")
    .max(50, "Máximo de 50 partes envolvidas por verificação."),
});

export type CreateConflictCheckInput = z.infer<typeof createConflictCheckSchema>;

export const reviewConflictCheckSchema = z.object({
  runNumber: z.coerce
    .number()
    .int("Número da execução deve ser um número inteiro.")
    .positive("Número da execução deve ser maior que zero."),
  conclusion: z.enum([
    "cleared",
    "conflict_confirmed",
    "cleared_with_reservations",
  ]),
  notes: z
    .string()
    .trim()
    .min(5, "Parecer fundamentado deve ter pelo menos 5 caracteres.")
    .max(5000, "Parecer não pode exceder 5000 caracteres."),
});

export type ReviewConflictCheckInput = z.infer<typeof reviewConflictCheckSchema>;

export const cancelConflictCheckSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Motivo do cancelamento deve ter pelo menos 3 caracteres.")
    .max(1000, "Motivo não pode exceder 1000 caracteres."),
});

export type CancelConflictCheckInput = z.infer<typeof cancelConflictCheckSchema>;

export const listConflictChecksQuerySchema = z.object({
  status: z
    .enum(["draft", "executing", "pending_review", "reviewed", "cancelled"])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().optional(),
});

export type ListConflictChecksQuery = z.infer<typeof listConflictChecksQuerySchema>;
