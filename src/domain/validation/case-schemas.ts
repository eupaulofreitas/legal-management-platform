import { z } from "zod";
import {
  validateCpf,
  validateCnpj,
  normalizeDigits,
  validateCnjProcessNumber,
} from "./document-validators";

const BRAZIL_STATES = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA",
  "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN",
  "RS", "RO", "RR", "SC", "SP", "SE", "TO"
] as const;

export const caseTypeSchema = z.enum(["judicial", "administrative", "extrajudicial"]);
export const caseStatusSchema = z.enum(["intake", "active", "suspended", "closed"]);
export const casePartySideSchema = z.enum(["represented", "opposing", "third_party"]);
export const caseNumberingSystemSchema = z.enum(["cnj", "administrative", "other"]);

export const LEGAL_AREAS = [
  "civil",
  "family_successions",
  "consumer",
  "labor",
  "social_security",
  "tax",
  "corporate",
  "administrative",
  "real_estate",
  "other",
] as const;

export const legalAreaSchema = z.enum(LEGAL_AREAS, {
  errorMap: () => ({ message: "Área jurídica inválida para o catálogo atual." }),
});
export const caseJurisdictionLevelSchema = z.enum([
  "first_instance",
  "second_instance",
  "superior",
  "supreme",
  "administrative",
  "extrajudicial",
]);
export const caseAdministrativeSphereSchema = z.enum(["federal", "state", "municipal", "other"]);
export const caseAccessClassificationSchema = z.enum(["standard", "restricted"]);

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de data inválido. Use YYYY-MM-DD.");

// Validador de valor da causa monetário (garante precisão decimal exata em string)
export const caseValueSchema = z
  .preprocess((val) => {
    if (typeof val === "number") {
      if (val < 0) return "__NEGATIVE__";
      return val.toFixed(2);
    }
    return val;
  }, z.string())
  .refine((val) => val !== "__NEGATIVE__" && !val.startsWith("-"), {
    message: "Valor não pode ser negativo.",
  })
  .refine((val) => /^\d+(\.\d{1,2})?$/.test(val), {
    message: "Valor deve ser numérico com até duas casas decimais.",
  })
  .refine(
    (val) => {
      const parts = val.split(".");
      const integerPart = parts[0] ?? "";
      return integerPart.length <= 13;
    },
    { message: "Valor excede a precisão máxima permitida (15 dígitos)." }
  )
  .nullable()
  .optional();

const DISALLOWED_PROCEDURAL_ROLES = [
  "testemunha",
  "perito",
  "advogado",
  "advogado da parte",
  "preposto",
  "representante legal",
  "representante",
];

export const initialPartySchema = z
  .object({
    clientId: z.string().uuid("ID de cliente inválido.").nullable().optional(),
    side: casePartySideSchema,
    proceduralRole: z.string().trim().min(2, "Papel processual deve ter pelo menos 2 caracteres."),
    personType: z.enum(["individual", "legal_entity"]),
    displayName: z.string().trim().min(2, "Nome da parte deve ter pelo menos 2 caracteres."),
    documentType: z.enum(["cpf", "cnpj"]).nullable().optional(),
    document: z.string().trim().nullable().optional(),
    notes: z.string().trim().nullable().optional(),
  })
  .superRefine((data, ctx) => {
    // 1. Participantes que não são parte não entram no catálogo de case_parties
    const normalizedRole = data.proceduralRole.trim().toLowerCase();
    if (DISALLOWED_PROCEDURAL_ROLES.includes(normalizedRole)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `O papel '${data.proceduralRole}' refere-se a participante processual, não a parte/sujeito da demanda.`,
        path: ["proceduralRole"],
      });
    }

    // 2. Parte vinculada a cliente não pode duplicar documento
    if (data.clientId) {
      if (data.document || data.documentType) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Partes vinculadas a um cliente do escritório derivam o documento do cadastro mestre. Não forneça documento na parte.",
          path: ["document"],
        });
      }
      return;
    }

    // 3. Parte externa (sem client_id)
    if (data.document && !data.documentType) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Tipo de documento obrigatório quando o documento for informado.",
        path: ["documentType"],
      });
    }

    if (!data.document && data.documentType) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Documento obrigatório quando o tipo for informado.",
        path: ["document"],
      });
    }

    if (data.document && data.documentType) {
      const digits = normalizeDigits(data.document);
      if (data.personType === "individual") {
        if (data.documentType !== "cpf") {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Pessoa física externa aceita apenas documento do tipo CPF.",
            path: ["documentType"],
          });
        } else if (!validateCpf(digits)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "CPF da parte inválido.",
            path: ["document"],
          });
        }
      } else if (data.personType === "legal_entity") {
        if (data.documentType !== "cnpj") {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Pessoa jurídica externa aceita apenas documento do tipo CNPJ.",
            path: ["documentType"],
          });
        } else if (!validateCnpj(digits)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "CNPJ da parte inválido.",
            path: ["document"],
          });
        }
      }
    }
  });

export const createCaseSchema = z
  .object({
    caseType: caseTypeSchema,
    status: caseStatusSchema.default("intake"),
    phase: z.string().trim().nullable().optional(),
    legalArea: legalAreaSchema,
    title: z.string().trim().min(3, "Título do caso deve ter pelo menos 3 caracteres.").max(255),
    summary: z.string().trim().nullable().optional(),
    caseClass: z.string().trim().max(100).nullable().optional(),
    matterSubject: z.string().trim().max(255).nullable().optional(),

    numberingSystem: caseNumberingSystemSchema.nullable().optional(),
    processNumber: z.string().trim().max(50).nullable().optional(),

    authorityName: z.string().trim().max(150).nullable().optional(),
    authorityUnit: z.string().trim().max(150).nullable().optional(),
    district: z.string().trim().max(100).nullable().optional(),
    state: z.enum(BRAZIL_STATES).nullable().optional(),
    city: z.string().trim().max(100).nullable().optional(),
    jurisdictionLevel: caseJurisdictionLevelSchema.nullable().optional(),
    administrativeSphere: caseAdministrativeSphereSchema.nullable().optional(),

    caseValue: caseValueSchema,
    currency: z.string().trim().length(3).default("BRL"),
    courtSecrecy: z.boolean().default(false),
    accessClassification: caseAccessClassificationSchema.default("standard"),
    responsibleUserId: z.string().trim().max(128).nullable().optional(),

    openedAt: dateStringSchema.optional().default(() => new Date().toISOString().slice(0, 10)),
    filedAt: dateStringSchema.nullable().optional(),
    closedAt: dateStringSchema.nullable().optional(),

    // Cliente principal mandatório no cadastro do caso
    clientId: z.string().uuid("ID de cliente principal obrigatório."),
    clientRole: z.string().trim().default("represented"),

    // Partes iniciais opcionais
    parties: z.array(initialPartySchema).optional().default([]),
  })
  .superRefine((data, ctx) => {
    // 1. Simetria de presença de número de processo
    if (data.processNumber && !data.numberingSystem) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "O sistema de numeração (numberingSystem) é obrigatório quando o número do processo for informado.",
        path: ["numberingSystem"],
      });
    }

    if (!data.processNumber && data.numberingSystem) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "O número do processo é obrigatório quando o sistema de numeração for informado.",
        path: ["processNumber"],
      });
    }

    // 2. Regras para numeração CNJ
    if (data.numberingSystem === "cnj") {
      if (data.caseType !== "judicial") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            data.caseType === "administrative"
              ? "Processos administrativos não podem utilizar numeração CNJ. O sistema de numeração CNJ só é permitido para processos judiciais."
              : "Casos extrajudiciais não podem utilizar numeração CNJ. O sistema de numeração CNJ só é permitido para processos judiciais.",
          path: ["numberingSystem"],
        });
      } else if (data.processNumber && !validateCnjProcessNumber(data.processNumber)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Número de processo CNJ inválido segundo o algoritmo oficial (Resolução CNJ nº 65/2008).",
          path: ["processNumber"],
        });
      }
    }

    // 3. Regras para numeração administrativa
    if (data.numberingSystem === "administrative" && data.caseType !== "administrative") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "O sistema de numeração administrativa é restrito a processos do tipo administrativo.",
        path: ["numberingSystem"],
      });
    }
  });

export const patchCaseSchema = z
  .object({
    version: z.number().int().positive("Versão para bloqueio concorrente é obrigatória."),
    title: z.string().trim().min(3).max(255).optional(),
    summary: z.string().trim().nullable().optional(),
    status: caseStatusSchema.optional(),
    phase: z.string().trim().nullable().optional(),
    legalArea: legalAreaSchema.optional(),
    caseClass: z.string().trim().max(100).nullable().optional(),
    matterSubject: z.string().trim().max(255).nullable().optional(),

    numberingSystem: caseNumberingSystemSchema.nullable().optional(),
    processNumber: z.string().trim().max(50).nullable().optional(),

    authorityName: z.string().trim().max(150).nullable().optional(),
    authorityUnit: z.string().trim().max(150).nullable().optional(),
    district: z.string().trim().max(100).nullable().optional(),
    state: z.enum(BRAZIL_STATES).nullable().optional(),
    city: z.string().trim().max(100).nullable().optional(),
    jurisdictionLevel: caseJurisdictionLevelSchema.nullable().optional(),
    administrativeSphere: caseAdministrativeSphereSchema.nullable().optional(),

    caseValue: caseValueSchema,
    currency: z.string().trim().length(3).optional(),
    courtSecrecy: z.boolean().optional(),
    accessClassification: caseAccessClassificationSchema.optional(),
    responsibleUserId: z.string().trim().max(128).nullable().optional(),

    openedAt: dateStringSchema.optional(),
    filedAt: dateStringSchema.nullable().optional(),
    closedAt: dateStringSchema.nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.numberingSystem === "cnj" && data.processNumber) {
      if (!validateCnjProcessNumber(data.processNumber)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Número de processo CNJ inválido segundo o algoritmo oficial.",
          path: ["processNumber"],
        });
      }
    }
  });

export const archiveCaseSchema = z.object({
  reason: z.string().trim().min(3, "Justificativa de arquivamento deve ter pelo menos 3 caracteres.").max(1000),
  version: z.number().int().positive("Versão concorrente é obrigatória."),
});

export const restoreCaseSchema = z.object({
  version: z.number().int().positive("Versão concorrente é obrigatória."),
});

export const addCaseClientSchema = z.object({
  clientId: z.string().uuid("ID de cliente inválido."),
  role: z.string().trim().min(2).default("represented"),
  isPrimary: z.boolean().default(false),
  notes: z.string().trim().nullable().optional(),
  expectedVersion: z.number().int().positive("Versão concorrente é obrigatória."),
});

export const patchCaseClientSchema = z.object({
  role: z.string().trim().min(2).optional(),
  isPrimary: z.boolean().optional(),
  notes: z.string().trim().nullable().optional(),
  expectedVersion: z.number().int().positive("Versão concorrente é obrigatória."),
});

export const removeCaseClientSchema = z.object({
  reason: z.string().trim().min(3, "Justificativa de remoção deve ter pelo menos 3 caracteres.").max(1000),
  expectedVersion: z.number().int().positive("Versão concorrente é obrigatória."),
});

export const restoreCaseClientSchema = z.object({
  expectedVersion: z.number().int().positive("Versão concorrente é obrigatória."),
});

export const addCasePartySchema = initialPartySchema.and(
  z.object({
    expectedVersion: z.number().int().positive("Versão concorrente é obrigatória."),
  })
);

export const patchCasePartySchema = z
  .object({
    side: casePartySideSchema.optional(),
    proceduralRole: z.string().trim().min(2).optional(),
    personType: z.enum(["individual", "legal_entity"]).optional(),
    displayName: z.string().trim().min(2).optional(),
    documentType: z.enum(["cpf", "cnpj"]).nullable().optional(),
    document: z.string().trim().nullable().optional(),
    notes: z.string().trim().nullable().optional(),
    expectedVersion: z.number().int().positive("Versão concorrente é obrigatória."),
  })
  .superRefine((data, ctx) => {
    if (data.proceduralRole) {
      const normalizedRole = data.proceduralRole.trim().toLowerCase();
      if (DISALLOWED_PROCEDURAL_ROLES.includes(normalizedRole)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `O papel '${data.proceduralRole}' refere-se a participante processual, não a parte/sujeito da demanda.`,
          path: ["proceduralRole"],
        });
      }
    }

    if (data.document && data.documentType && data.personType) {
      const digits = normalizeDigits(data.document);
      if (data.personType === "individual" && data.documentType === "cpf") {
        if (!validateCpf(digits)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "CPF da parte inválido.",
            path: ["document"],
          });
        }
      } else if (data.personType === "legal_entity" && data.documentType === "cnpj") {
        if (!validateCnpj(digits)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "CNPJ da parte inválido.",
            path: ["document"],
          });
        }
      }
    }
  });

export const removeCasePartySchema = z.object({
  reason: z.string().trim().min(3, "Justificativa de remoção deve ter pelo menos 3 caracteres.").max(1000),
  expectedVersion: z.number().int().positive("Versão concorrente é obrigatória."),
});

export const restoreCasePartySchema = z.object({
  expectedVersion: z.number().int().positive("Versão concorrente é obrigatória."),
});

export const listCasesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  type: caseTypeSchema.optional(),
  status: caseStatusSchema.optional(),
  legalArea: z.string().trim().optional(),
  clientId: z.string().uuid().optional(),
  responsibleUserId: z.string().trim().optional(),
  archived: z
    .enum(["true", "false", "all"])
    .default("false")
    .transform((val) => (val === "all" ? "all" : val === "true")),
});

export type CreateCaseInput = z.infer<typeof createCaseSchema>;
export type PatchCaseInput = z.infer<typeof patchCaseSchema>;
export type ArchiveCaseInput = z.infer<typeof archiveCaseSchema>;
export type RestoreCaseInput = z.infer<typeof restoreCaseSchema>;
export type AddCaseClientInput = z.infer<typeof addCaseClientSchema>;
export type PatchCaseClientInput = z.infer<typeof patchCaseClientSchema>;
export type RemoveCaseClientInput = z.infer<typeof removeCaseClientSchema>;
export type RestoreCaseClientInput = z.infer<typeof restoreCaseClientSchema>;
export type AddCasePartyInput = z.infer<typeof addCasePartySchema>;
export type PatchCasePartyInput = z.infer<typeof patchCasePartySchema>;
export type RemoveCasePartyInput = z.infer<typeof removeCasePartySchema>;
export type RestoreCasePartyInput = z.infer<typeof restoreCasePartySchema>;
export type ListCasesQuery = z.infer<typeof listCasesQuerySchema>;
