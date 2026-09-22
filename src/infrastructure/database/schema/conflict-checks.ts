import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  jsonb,
  timestamp,
  index,
  uniqueIndex,
  unique,
  foreignKey,
  check,
} from "drizzle-orm/pg-core";
import { sql, relations } from "drizzle-orm";
import { clients } from "./clients";

/**
 * Tabela raiz agregada de Verificação de Conflito de Interesses.
 * O status representa o workflow funcional ('draft', 'executing', 'pending_review', 'cancelled').
 */
export const conflictChecks = pgTable(
  "conflict_checks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matterDescription: text("matter_description").notNull(),
    status: varchar("status", { length: 20 }).default("draft").notNull(),
    requestedBy: varchar("requested_by", { length: 128 }).notNull(),
    cancelledBy: varchar("cancelled_by", { length: 128 }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: "date" }),
    cancelReason: text("cancel_reason"),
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
      "chk_conflict_check_status",
      sql`${table.status} IN ('draft', 'executing', 'pending_review', 'reviewed', 'cancelled')`
    ),
    check("chk_conflict_check_version", sql`${table.version} >= 1`),
    check(
      "chk_conflict_check_cancellation",
      sql`(${table.status} = 'cancelled' AND ${table.cancelledBy} IS NOT NULL AND ${table.cancelledAt} IS NOT NULL AND ${table.cancelReason} IS NOT NULL AND length(trim(${table.cancelReason})) > 0) OR (${table.status} != 'cancelled' AND ${table.cancelledBy} IS NULL AND ${table.cancelledAt} IS NULL AND ${table.cancelReason} IS NULL)`
    ),
    index("conflict_checks_status_created_idx").on(table.status, table.createdAt),
    index("conflict_checks_requested_by_idx").on(table.requestedBy, table.createdAt),
  ]
);

/**
 * Partes envolvidas na consulta prévia (clientes proponentes, partes adversárias, coligadas, terceiros).
 */
export const conflictCheckSubjects = pgTable(
  "conflict_check_subjects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conflictCheckId: uuid("conflict_check_id")
      .notNull()
      .references(() => conflictChecks.id, { onDelete: "cascade" }),
    role: varchar("role", { length: 30 }).notNull(),
    personType: varchar("person_type", { length: 20 }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    normalizedName: varchar("normalized_name", { length: 255 }).notNull(),
    document: varchar("document", { length: 14 }),
    documentType: varchar("document_type", { length: 10 }),
    email: varchar("email", { length: 255 }),
    normalizedEmail: varchar("normalized_email", { length: 255 }),
    phone: varchar("phone", { length: 50 }),
    normalizedPhone: varchar("normalized_phone", { length: 20 }),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "chk_subject_role",
      sql`${table.role} IN ('prospective_client', 'opposing_party', 'related_party', 'other')`
    ),
    check(
      "chk_subject_person_type",
      sql`${table.personType} IN ('individual', 'legal_entity')`
    ),
    check(
      "chk_subject_doc_presence",
      sql`(${table.document} IS NULL AND ${table.documentType} IS NULL) OR (${table.document} IS NOT NULL AND ${table.documentType} IS NOT NULL)`
    ),
    check(
      "chk_subject_pf_doc",
      sql`(${table.personType} = 'individual' AND (${table.documentType} IS NULL OR ${table.documentType} = 'cpf') AND (${table.document} IS NULL OR ${table.document} ~ '^[0-9]{11}$')) OR (${table.personType} = 'legal_entity')`
    ),
    check(
      "chk_subject_pj_doc",
      sql`(${table.personType} = 'legal_entity' AND (${table.documentType} IS NULL OR ${table.documentType} = 'cnpj') AND (${table.document} IS NULL OR ${table.document} ~ '^[0-9]{14}$')) OR (${table.personType} = 'individual')`
    ),
    // Garantia relacional para FK composta a partir de matches
    unique("conflict_check_subjects_id_check_uniq").on(
      table.id,
      table.conflictCheckId
    ),
    index("conflict_check_subjects_check_id_idx").on(table.conflictCheckId),
    index("conflict_check_subjects_doc_idx")
      .on(table.document)
      .where(sql`${table.document} IS NOT NULL`),
    index("conflict_check_subjects_norm_name_idx").on(table.normalizedName),
    index("conflict_check_subjects_norm_email_idx")
      .on(table.normalizedEmail)
      .where(sql`${table.normalizedEmail} IS NOT NULL`),
    index("conflict_check_subjects_norm_phone_idx")
      .on(table.normalizedPhone)
      .where(sql`${table.normalizedPhone} IS NOT NULL`),
  ]
);

/**
 * Execuções e histórico de revisões humanas imutáveis por corrida (run).
 * O status representa a execução técnica ('running', 'completed', 'failed').
 * A conclusão humana pertence exclusivamente a este registro.
 */
export const conflictCheckRuns = pgTable(
  "conflict_check_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conflictCheckId: uuid("conflict_check_id")
      .notNull()
      .references(() => conflictChecks.id, { onDelete: "cascade" }),
    runNumber: integer("run_number").notNull(),
    status: varchar("status", { length: 20 }).default("running").notNull(),
    executedBy: varchar("executed_by", { length: 128 }).notNull(),
    matchCount: integer("match_count").default(0).notNull(),
    hasStrongMatch: boolean("has_strong_match").default(false).notNull(),
    errorMessage: text("error_message"),
    executionDurationMs: integer("execution_duration_ms"),
    startedAt: timestamp("started_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true, mode: "date" }),

    // Conclusão e parecer humano vinculados estritamente ao run
    conclusion: varchar("conclusion", { length: 45 }),
    conclusionNotes: text("conclusion_notes"),
    reviewedBy: varchar("reviewed_by", { length: 128 }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: "date" }),
  },
  (table) => [
    check("chk_run_number", sql`${table.runNumber} >= 1`),
    check("chk_run_match_count", sql`${table.matchCount} >= 0`),
    check(
      "chk_run_duration",
      sql`${table.executionDurationMs} IS NULL OR ${table.executionDurationMs} >= 0`
    ),
    check(
      "chk_run_status",
      sql`${table.status} IN ('running', 'completed', 'failed')`
    ),
    check(
      "chk_run_temporal_consistency",
      sql`(${table.status} = 'running' AND ${table.completedAt} IS NULL) OR (${table.status} IN ('completed', 'failed') AND ${table.completedAt} IS NOT NULL)`
    ),
    check(
      "chk_run_conclusion",
      sql`${table.conclusion} IS NULL OR ${table.conclusion} IN ('cleared', 'conflict_confirmed', 'cleared_with_reservations')`
    ),
    check(
      "chk_run_review_consistency",
      sql`(${table.conclusion} IS NULL AND ${table.reviewedBy} IS NULL AND ${table.reviewedAt} IS NULL) OR (${table.conclusion} IS NOT NULL AND ${table.status} = 'completed' AND ${table.reviewedBy} IS NOT NULL AND ${table.reviewedAt} IS NOT NULL)`
    ),
    // Garantia relacional para FK composta a partir de matches
    unique("conflict_check_runs_id_check_uniq").on(
      table.id,
      table.conflictCheckId
    ),
    uniqueIndex("conflict_check_runs_check_run_number_uniq").on(
      table.conflictCheckId,
      table.runNumber
    ),
    index("conflict_check_runs_check_run_idx").on(
      table.conflictCheckId,
      table.runNumber
    ),
  ]
);

/**
 * Evidências fáticas e correspondências identificadas pelo motor de busca.
 * Integridade relacional composta: garante que run e subject pertençam ao mesmo conflict_check_id.
 */
export const conflictCheckMatches = pgTable(
  "conflict_check_matches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conflictCheckId: uuid("conflict_check_id")
      .notNull()
      .references(() => conflictChecks.id, { onDelete: "cascade" }),
    runId: uuid("run_id").notNull(),
    subjectId: uuid("subject_id").notNull(),
    matchedEntityType: varchar("matched_entity_type", { length: 30 }).notNull(),
    matchedEntityId: uuid("matched_entity_id").notNull(),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    matchType: varchar("match_type", { length: 30 }).notNull(),
    signalStrength: varchar("signal_strength", { length: 10 }).notNull(),
    matchedField: varchar("matched_field", { length: 50 }).notNull(),
    entitySnapshot: jsonb("entity_snapshot").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "chk_match_signal_strength",
      sql`${table.signalStrength} IN ('strong', 'medium', 'weak')`
    ),
    check(
      "chk_match_type",
      sql`${table.matchType} IN ('DOCUMENT_EXACT', 'NAME_EXACT', 'CONTACT_EMAIL_EXACT', 'CONTACT_PHONE_EXACT')`
    ),
    // Foreign keys compostas que garantem no PostgreSQL que o run e o subject pertencem ao mesmo conflict_check_id
    foreignKey({
      columns: [table.runId, table.conflictCheckId],
      foreignColumns: [conflictCheckRuns.id, conflictCheckRuns.conflictCheckId],
      name: "fk_matches_run_and_check",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.subjectId, table.conflictCheckId],
      foreignColumns: [conflictCheckSubjects.id, conflictCheckSubjects.conflictCheckId],
      name: "fk_matches_subject_and_check",
    }).onDelete("cascade"),
    uniqueIndex("conflict_check_matches_run_subject_dedup_idx").on(
      table.runId,
      table.subjectId,
      table.matchType,
      table.matchedEntityType,
      table.matchedEntityId,
      table.matchedField
    ),
    index("conflict_check_matches_run_id_idx").on(table.runId),
    index("conflict_check_matches_client_id_idx").on(table.clientId),
    index("conflict_check_matches_signal_idx").on(table.signalStrength),
  ]
);

// Relações entre tabelas no Drizzle
export const conflictChecksRelations = relations(conflictChecks, ({ many }) => ({
  subjects: many(conflictCheckSubjects),
  runs: many(conflictCheckRuns),
  matches: many(conflictCheckMatches),
}));

export const conflictCheckSubjectsRelations = relations(
  conflictCheckSubjects,
  ({ one, many }) => ({
    check: one(conflictChecks, {
      fields: [conflictCheckSubjects.conflictCheckId],
      references: [conflictChecks.id],
    }),
    client: one(clients, {
      fields: [conflictCheckSubjects.clientId],
      references: [clients.id],
    }),
    matches: many(conflictCheckMatches),
  })
);

export const conflictCheckRunsRelations = relations(
  conflictCheckRuns,
  ({ one, many }) => ({
    check: one(conflictChecks, {
      fields: [conflictCheckRuns.conflictCheckId],
      references: [conflictChecks.id],
    }),
    matches: many(conflictCheckMatches),
  })
);

export const conflictCheckMatchesRelations = relations(
  conflictCheckMatches,
  ({ one }) => ({
    check: one(conflictChecks, {
      fields: [conflictCheckMatches.conflictCheckId],
      references: [conflictChecks.id],
    }),
    run: one(conflictCheckRuns, {
      fields: [conflictCheckMatches.runId],
      references: [conflictCheckRuns.id],
    }),
    subject: one(conflictCheckSubjects, {
      fields: [conflictCheckMatches.subjectId],
      references: [conflictCheckSubjects.id],
    }),
    client: one(clients, {
      fields: [conflictCheckMatches.clientId],
      references: [clients.id],
    }),
  })
);
