import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

/**
 * Tabela de Auditoria Base (append-only).
 *
 * REGRAS DE SEGURANÇA E LGPD:
 * - Append-only: Não possui endpoints ou permissões de UPDATE ou DELETE na aplicação.
 * - Sem FK para a entidade auditada: Os registros de auditoria sobrevivem independentemente,
 *   mesmo se a entidade auditada for removida ou arquivada.
 * - Sem dados pessoais sensíveis: Não armazena e-mail do autor, CPF, CNPJ, endereços ou
 *   telefones de clientes. O campo `affected_fields` registra exclusivamente a lista com
 *   os nomes dos campos que foram modificados.
 * - `actor_id` armazena o Firebase UID estável do usuário autenticado obtido server-side.
 */
export const auditEvents = pgTable(
  "audit_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: varchar("actor_id", { length: 128 }).notNull(), // Firebase UID do operador autenticado
    action: varchar("action", { length: 50 }).notNull(), // 'client.created', 'client.updated', etc.
    entityType: varchar("entity_type", { length: 50 }).default("client").notNull(),
    entityId: uuid("entity_id").notNull(), // ID da entidade auditada (sem FK cascade)
    correlationId: uuid("correlation_id").notNull(), // Trace/request correlation ID
    affectedFields: jsonb("affected_fields").$type<string[]>().default([]).notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),

    // Timestamp técnico em UTC com timezone
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("audit_events_entity_idx").on(table.entityType, table.entityId, table.createdAt),
    index("audit_events_correlation_id_idx").on(table.correlationId),
    index("audit_events_actor_created_idx").on(table.actorId, table.createdAt),
  ]
);
