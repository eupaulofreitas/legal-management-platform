import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  numeric,
  date,
  timestamp,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";
import { sql, relations } from "drizzle-orm";
import { clients } from "./clients";

/**
 * Tabela raiz de Processos e Casos Jurídicos (legal_cases).
 * Representa demandas judiciais, administrativas e extrajudiciais.
 */
export const legalCases = pgTable(
  "legal_cases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    caseType: varchar("case_type", { length: 30 }).notNull(), // 'judicial' | 'administrative' | 'extrajudicial'
    status: varchar("status", { length: 20 }).default("intake").notNull(), // 'intake' | 'active' | 'suspended' | 'closed'
    phase: varchar("phase", { length: 50 }),
    legalArea: varchar("legal_area", { length: 50 }).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    summary: text("summary"),
    caseClass: varchar("case_class", { length: 100 }),
    matterSubject: varchar("matter_subject", { length: 255 }),

    // Identificação processual e jurisdicional/administrativa
    numberingSystem: varchar("numbering_system", { length: 20 }), // 'cnj' | 'administrative' | 'other'
    processNumber: varchar("process_number", { length: 50 }),
    normalizedProcessNumber: varchar("normalized_process_number", { length: 50 }),
    authorityName: varchar("authority_name", { length: 150 }),
    authorityUnit: varchar("authority_unit", { length: 150 }),
    district: varchar("district", { length: 100 }),
    state: varchar("state", { length: 2 }),
    city: varchar("city", { length: 100 }),
    jurisdictionLevel: varchar("jurisdiction_level", { length: 30 }),
    administrativeSphere: varchar("administrative_sphere", { length: 20 }),

    // Aspectos financeiros e segurança
    caseValue: numeric("case_value", { precision: 15, scale: 2 }),
    currency: varchar("currency", { length: 3 }).default("BRL").notNull(),
    courtSecrecy: boolean("court_secrecy").default(false).notNull(),
    accessClassification: varchar("access_classification", { length: 20 }).default("standard").notNull(),
    responsibleUserId: varchar("responsible_user_id", { length: 128 }),
    source: varchar("source", { length: 30 }).default("manual").notNull(),

    // Datas operacionais
    openedAt: date("opened_at").default(sql`CURRENT_DATE`).notNull(),
    filedAt: date("filed_at"),
    closedAt: date("closed_at"),

    // Arquivamento operacional independente
    archivedAt: timestamp("archived_at", { withTimezone: true, mode: "date" }),
    archivedBy: varchar("archived_by", { length: 128 }),
    archiveReason: text("archive_reason"),

    // Concorrência e timestamps técnicos
    version: integer("version").default(1).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "chk_legal_cases_type",
      sql`${table.caseType} IN ('judicial', 'administrative', 'extrajudicial')`
    ),
    check(
      "chk_legal_cases_status",
      sql`${table.status} IN ('intake', 'active', 'suspended', 'closed')`
    ),
    check(
      "chk_legal_cases_access_classification",
      sql`${table.accessClassification} IN ('standard', 'restricted')`
    ),
    check("chk_legal_cases_version", sql`${table.version} >= 1`),
    check("chk_legal_cases_currency", sql`${table.currency} ~ '^[A-Z]{3}$'`),
    check(
      "chk_legal_cases_case_value_positive",
      sql`${table.caseValue} IS NULL OR ${table.caseValue} >= 0`
    ),
    check(
      "chk_legal_cases_legal_area_format",
      sql`${table.legalArea} ~ '^[a-z][a-z0-9_]*$'`
    ),
    check(
      "chk_legal_cases_source",
      sql`${table.source} IN ('manual', 'import', 'publication', 'integration')`
    ),
    check(
      "chk_legal_cases_archive_consistency",
      sql`(${table.archivedAt} IS NULL AND ${table.archivedBy} IS NULL AND ${table.archiveReason} IS NULL) OR (${table.archivedAt} IS NOT NULL AND ${table.archivedBy} IS NOT NULL AND ${table.archiveReason} IS NOT NULL AND length(trim(${table.archiveReason})) > 0)`
    ),
    check(
      "chk_legal_cases_process_symmetry",
      sql`(${table.processNumber} IS NULL AND ${table.normalizedProcessNumber} IS NULL AND ${table.numberingSystem} IS NULL) OR (${table.processNumber} IS NOT NULL AND ${table.normalizedProcessNumber} IS NOT NULL AND ${table.numberingSystem} IS NOT NULL)`
    ),
    check(
      "chk_legal_cases_numbering_system",
      sql`${table.numberingSystem} IS NULL OR ${table.numberingSystem} IN ('cnj', 'administrative', 'other')`
    ),
    check(
      "chk_legal_cases_cnj_rules",
      sql`(${table.numberingSystem} = 'cnj' AND ${table.caseType} = 'judicial' AND ${table.normalizedProcessNumber} ~ '^[0-9]{20}$') OR (${table.numberingSystem} IS NULL OR ${table.numberingSystem} <> 'cnj')`
    ),
    check(
      "chk_legal_cases_admin_rules",
      sql`(${table.numberingSystem} = 'administrative' AND ${table.caseType} = 'administrative') OR (${table.numberingSystem} IS NULL OR ${table.numberingSystem} <> 'administrative')`
    ),
    uniqueIndex("legal_cases_cnj_unique_idx")
      .on(table.normalizedProcessNumber)
      .where(sql`${table.numberingSystem} = 'cnj' AND ${table.normalizedProcessNumber} IS NOT NULL`),
    index("legal_cases_status_created_idx").on(table.status, table.createdAt),
    index("legal_cases_archived_at_idx").on(table.archivedAt),
    index("legal_cases_type_area_idx").on(table.caseType, table.legalArea),
    index("legal_cases_responsible_idx")
      .on(table.responsibleUserId)
      .where(sql`${table.responsibleUserId} IS NOT NULL`),
  ]
);

/**
 * Tabela de Associação N:N entre Casos e Clientes (case_clients).
 */
export const caseClients = pgTable(
  "case_clients",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => legalCases.id, { onDelete: "cascade" }),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "restrict" }),
    role: varchar("role", { length: 50 }).default("represented").notNull(),
    isPrimary: boolean("is_primary").default(false).notNull(),
    notes: text("notes"),
    removedAt: timestamp("removed_at", { withTimezone: true, mode: "date" }),
    removedBy: varchar("removed_by", { length: 128 }),
    removalReason: text("removal_reason"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "chk_case_clients_removal_consistency",
      sql`(${table.removedAt} IS NULL AND ${table.removedBy} IS NULL AND ${table.removalReason} IS NULL) OR (${table.removedAt} IS NOT NULL AND ${table.removedBy} IS NOT NULL AND ${table.removalReason} IS NOT NULL AND length(trim(${table.removalReason})) > 0)`
    ),
    uniqueIndex("case_clients_active_unique_idx")
      .on(table.caseId, table.clientId)
      .where(sql`${table.removedAt} IS NULL`),
    uniqueIndex("case_clients_active_primary_idx")
      .on(table.caseId)
      .where(sql`${table.isPrimary} = true AND ${table.removedAt} IS NULL`),
    index("case_clients_case_id_idx").on(table.caseId),
    index("case_clients_client_id_idx").on(table.clientId),
  ]
);

/**
 * Tabela de Partes do Caso (case_parties).
 * Representa partes do polo representado, polo adverso e terceiros interessados.
 */
export const caseParties = pgTable(
  "case_parties",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => legalCases.id, { onDelete: "cascade" }),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "restrict" }),
    side: varchar("side", { length: 20 }).notNull(), // 'represented' | 'opposing' | 'third_party'
    proceduralRole: varchar("procedural_role", { length: 50 }).notNull(), // 'autor', 'reu', 'reclamada', etc.
    personType: varchar("person_type", { length: 20 }).notNull(), // 'individual' | 'legal_entity'
    displayName: varchar("display_name", { length: 255 }).notNull(),
    normalizedName: varchar("normalized_name", { length: 255 }).notNull(),
    documentType: varchar("document_type", { length: 10 }), // 'cpf' | 'cnpj'
    document: varchar("document", { length: 20 }),
    notes: text("notes"),
    removedAt: timestamp("removed_at", { withTimezone: true, mode: "date" }),
    removedBy: varchar("removed_by", { length: 128 }),
    removalReason: text("removal_reason"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "chk_case_parties_side",
      sql`${table.side} IN ('represented', 'opposing', 'third_party')`
    ),
    check(
      "chk_case_parties_person_type",
      sql`${table.personType} IN ('individual', 'legal_entity')`
    ),
    check(
      "chk_case_parties_removal_consistency",
      sql`(${table.removedAt} IS NULL AND ${table.removedBy} IS NULL AND ${table.removalReason} IS NULL) OR (${table.removedAt} IS NOT NULL AND ${table.removedBy} IS NOT NULL AND ${table.removalReason} IS NOT NULL AND length(trim(${table.removalReason})) > 0)`
    ),
    check(
      "chk_case_parties_client_no_document",
      sql`(${table.clientId} IS NOT NULL AND ${table.document} IS NULL AND ${table.documentType} IS NULL) OR (${table.clientId} IS NULL)`
    ),
    check(
      "chk_case_parties_external_document_rules",
      sql`(${table.clientId} IS NULL AND ${table.document} IS NULL AND ${table.documentType} IS NULL) OR (${table.clientId} IS NULL AND ${table.personType} = 'individual' AND ${table.documentType} = 'cpf' AND ${table.document} ~ '^[0-9]{11}$') OR (${table.clientId} IS NULL AND ${table.personType} = 'legal_entity' AND ${table.documentType} = 'cnpj' AND ${table.document} ~ '^[0-9]{14}$')`
    ),
    uniqueIndex("case_parties_active_client_unique_idx")
      .on(table.caseId, table.clientId, table.side, table.proceduralRole)
      .where(sql`${table.clientId} IS NOT NULL AND ${table.removedAt} IS NULL`),
    uniqueIndex("case_parties_active_doc_unique_idx")
      .on(table.caseId, table.documentType, table.document, table.side, table.proceduralRole)
      .where(sql`${table.document} IS NOT NULL AND ${table.removedAt} IS NULL`),
    index("case_parties_case_id_idx").on(table.caseId),
    index("case_parties_side_idx").on(table.caseId, table.side),
    index("case_parties_client_id_idx").on(table.clientId),
    index("case_parties_norm_name_idx").on(table.normalizedName),
    index("case_parties_doc_idx")
      .on(table.document)
      .where(sql`${table.document} IS NOT NULL`),
  ]
);

// Relacionamentos Drizzle
export const legalCasesRelations = relations(legalCases, ({ many }) => ({
  clients: many(caseClients),
  parties: many(caseParties),
}));

export const caseClientsRelations = relations(caseClients, ({ one }) => ({
  case: one(legalCases, {
    fields: [caseClients.caseId],
    references: [legalCases.id],
  }),
  client: one(clients, {
    fields: [caseClients.clientId],
    references: [clients.id],
  }),
}));

export const casePartiesRelations = relations(caseParties, ({ one }) => ({
  case: one(legalCases, {
    fields: [caseParties.caseId],
    references: [legalCases.id],
  }),
  client: one(clients, {
    fields: [caseParties.clientId],
    references: [clients.id],
  }),
}));
