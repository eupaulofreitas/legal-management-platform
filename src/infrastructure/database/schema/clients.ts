import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  date,
  timestamp,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";
import { sql, relations } from "drizzle-orm";

/**
 * Tabela principal de Clientes (Pessoa Física e Pessoa Jurídica).
 *
 * NOTA ARQUITETURAL SOBRE STATUS E ARQUIVAMENTO:
 * - `status` ('prospect' | 'active' | 'former') representa a relação jurídica com o escritório.
 * - `archived_at` representa arquivamento operacional / visibilidade nas listagens.
 * - Arquivar ou restaurar NÃO altera automaticamente o status.
 * - Ex-clientes ('former') e clientes ativos ('active') podem estar arquivados ou não.
 */
export const clients = pgTable(
  "clients",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    personType: varchar("person_type", { length: 20 }).notNull(), // 'individual' | 'legal_entity'
    status: varchar("status", { length: 20 }).default("prospect").notNull(), // 'prospect' | 'active' | 'former'

    // Campos exclusivos de Pessoa Física (individual)
    name: varchar("name", { length: 255 }),
    cpf: varchar("cpf", { length: 11 }),
    birthDate: date("birth_date"), // YYYY-MM-DD sem timezone

    // Campos exclusivos de Pessoa Jurídica (legal_entity)
    companyName: varchar("company_name", { length: 255 }),
    tradeName: varchar("trade_name", { length: 255 }),
    cnpj: varchar("cnpj", { length: 14 }),

    // Campos de normalização determinística para busca de conflito
    normalizedName: varchar("normalized_name", { length: 255 }),
    normalizedCompanyName: varchar("normalized_company_name", { length: 255 }),
    normalizedTradeName: varchar("normalized_trade_name", { length: 255 }),

    // Observações internas e notas
    notes: text("notes"),

    // Timestamps técnicos em UTC (com timezone)
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),

    // Arquivamento operacional independente
    archivedAt: timestamp("archived_at", { withTimezone: true, mode: "date" }),
    archivedBy: varchar("archived_by", { length: 128 }),
    archiveReason: text("archive_reason"),
  },
  (table) => [
    // Validação estrita de valores para person_type e status
    check("chk_client_person_type", sql`${table.personType} IN ('individual', 'legal_entity')`),
    check("chk_client_status", sql`${table.status} IN ('prospect', 'active', 'former')`),

    // Check constraint para campos de Pessoa Física
    check(
      "chk_client_individual_fields",
      sql`(${table.personType} = 'individual' AND ${table.name} IS NOT NULL AND ${table.companyName} IS NULL AND ${table.tradeName} IS NULL AND ${table.cnpj} IS NULL) OR (${table.personType} = 'legal_entity')`
    ),

    // Check constraint para campos de Pessoa Jurídica
    check(
      "chk_client_legal_entity_fields",
      sql`(${table.personType} = 'legal_entity' AND ${table.companyName} IS NOT NULL AND ${table.name} IS NULL AND ${table.birthDate} IS NULL AND ${table.cpf} IS NULL) OR (${table.personType} = 'individual')`
    ),

    // Formato estrutural de CPF e CNPJ: NULL ou dígitos exatos
    check(
      "chk_client_cpf_format",
      sql`${table.cpf} IS NULL OR ${table.cpf} ~ '^[0-9]{11}$'`
    ),
    check(
      "chk_client_cnpj_format",
      sql`${table.cnpj} IS NULL OR ${table.cnpj} ~ '^[0-9]{14}$'`
    ),

    // Índice único parcial para CPF (garante unicidade quando informado, inclusive sob concorrência)
    uniqueIndex("clients_cpf_unique_idx")
      .on(table.cpf)
      .where(sql`${table.cpf} IS NOT NULL`),

    // Índice único parcial para CNPJ (garante unicidade quando informado, inclusive sob concorrência)
    uniqueIndex("clients_cnpj_unique_idx")
      .on(table.cnpj)
      .where(sql`${table.cnpj} IS NOT NULL`),

    // Índices operacionais para filtros e ordenação determinística
    index("clients_status_type_created_idx").on(table.status, table.personType, table.createdAt),
    index("clients_archived_at_idx").on(table.archivedAt),

    // Índices B-Tree para busca determinística de igualdade de nomes
    index("clients_norm_name_idx").on(table.normalizedName).where(sql`${table.normalizedName} IS NOT NULL`),
    index("clients_norm_company_name_idx").on(table.normalizedCompanyName).where(sql`${table.normalizedCompanyName} IS NOT NULL`),
    index("clients_norm_trade_name_idx").on(table.normalizedTradeName).where(sql`${table.normalizedTradeName} IS NOT NULL`),
  ]
);

/**
 * Tabela de Contatos do Cliente (1:N).
 */
export const clientContacts = pgTable(
  "client_contacts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 20 }).notNull(), // 'email' | 'phone' | 'mobile'
    value: varchar("value", { length: 255 }).notNull(),
    label: varchar("label", { length: 50 }),
    isPrimary: boolean("is_primary").default(false).notNull(),

    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check("chk_contact_type", sql`${table.type} IN ('email', 'phone', 'mobile')`),
    index("client_contacts_client_id_idx").on(table.clientId),

    // Ajuste obrigatório: Garantir no máximo um contato principal POR TIPO para cada cliente
    uniqueIndex("client_contacts_primary_per_type_idx")
      .on(table.clientId, table.type)
      .where(sql`${table.isPrimary} = true`),
  ]
);

/**
 * Tabela de Endereços do Cliente (1:N).
 */
export const clientAddresses = pgTable(
  "client_addresses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    postalCode: varchar("postal_code", { length: 20 }), // Código postal (obrigatório 8 dígitos para BR, opcional até 20 chars para internacional)
    street: varchar("street", { length: 255 }).notNull(),
    number: varchar("number", { length: 50 }).notNull(),
    complement: varchar("complement", { length: 100 }),
    neighborhood: varchar("neighborhood", { length: 100 }).notNull(),
    city: varchar("city", { length: 100 }).notNull(),
    state: varchar("state", { length: 50 }), // UF (obrigatória para BR) / Estado ou Província (opcional para internacional)
    country: varchar("country", { length: 50 }).default("BR").notNull(),
    type: varchar("type", { length: 20 }).default("commercial").notNull(), // 'residential' | 'commercial' | 'billing' | 'correspondence'
    isPrimary: boolean("is_primary").default(false).notNull(),

    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "chk_address_type",
      sql`${table.type} IN ('residential', 'commercial', 'billing', 'correspondence')`
    ),
    // Regra de código postal: BR exige exatamente 8 dígitos ASCII; internacional permite NULL ou string válida sem caracteres de controle
    check(
      "chk_address_postal_code",
      sql`(${table.country} = 'BR' AND ${table.postalCode} IS NOT NULL AND ${table.postalCode} ~ '^[0-9]{8}$') OR (${table.country} <> 'BR' AND (${table.postalCode} IS NULL OR (${table.postalCode} !~ '[\\x00-\\x1F\\x7F]' AND length(trim(${table.postalCode})) > 0)))`
    ),
    // Regra de estado/UF: BR exige preenchimento com uma das 27 UFs; internacional permite NULL ou string válida até 50 chars sem caracteres de controle
    check(
      "chk_address_brazil_state",
      sql`(${table.country} = 'BR' AND ${table.state} IS NOT NULL AND ${table.state} IN ('AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO')) OR (${table.country} <> 'BR' AND (${table.state} IS NULL OR (${table.state} !~ '[\\x00-\\x1F\\x7F]' AND length(trim(${table.state})) > 0)))`
    ),
    index("client_addresses_client_id_idx").on(table.clientId),

    // Ajuste obrigatório: Garantir no máximo UM endereço principal por cliente (independentemente do tipo)
    uniqueIndex("client_addresses_primary_idx")
      .on(table.clientId)
      .where(sql`${table.isPrimary} = true`),
  ]
);

/**
 * Relacionamentos relacionais do Drizzle ORM
 */
export const clientsRelations = relations(clients, ({ many }) => ({
  contacts: many(clientContacts),
  addresses: many(clientAddresses),
}));

export const clientContactsRelations = relations(clientContacts, ({ one }) => ({
  client: one(clients, {
    fields: [clientContacts.clientId],
    references: [clients.id],
  }),
}));

export const clientAddressesRelations = relations(clientAddresses, ({ one }) => ({
  client: one(clients, {
    fields: [clientAddresses.clientId],
    references: [clients.id],
  }),
}));
