CREATE TABLE "client_addresses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"postal_code" varchar(20),
	"street" varchar(255) NOT NULL,
	"number" varchar(50) NOT NULL,
	"complement" varchar(100),
	"neighborhood" varchar(100) NOT NULL,
	"city" varchar(100) NOT NULL,
	"state" varchar(50),
	"country" varchar(50) DEFAULT 'BR' NOT NULL,
	"type" varchar(20) DEFAULT 'commercial' NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_address_type" CHECK ("client_addresses"."type" IN ('residential', 'commercial', 'billing', 'correspondence')),
	CONSTRAINT "chk_address_postal_code" CHECK (("client_addresses"."country" = 'BR' AND "client_addresses"."postal_code" IS NOT NULL AND "client_addresses"."postal_code" ~ '^[0-9]{8}$') OR ("client_addresses"."country" <> 'BR' AND ("client_addresses"."postal_code" IS NULL OR ("client_addresses"."postal_code" !~ '[\x00-\x1F\x7F]' AND length(trim("client_addresses"."postal_code")) > 0)))),
	CONSTRAINT "chk_address_brazil_state" CHECK (("client_addresses"."country" = 'BR' AND "client_addresses"."state" IS NOT NULL AND "client_addresses"."state" IN ('AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO')) OR ("client_addresses"."country" <> 'BR' AND ("client_addresses"."state" IS NULL OR ("client_addresses"."state" !~ '[\x00-\x1F\x7F]' AND length(trim("client_addresses"."state")) > 0))))
);
--> statement-breakpoint
CREATE TABLE "client_contacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"type" varchar(20) NOT NULL,
	"value" varchar(255) NOT NULL,
	"label" varchar(50),
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_contact_type" CHECK ("client_contacts"."type" IN ('email', 'phone', 'mobile'))
);
--> statement-breakpoint
CREATE TABLE "clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_type" varchar(20) NOT NULL,
	"status" varchar(20) DEFAULT 'prospect' NOT NULL,
	"name" varchar(255),
	"cpf" varchar(11),
	"birth_date" date,
	"company_name" varchar(255),
	"trade_name" varchar(255),
	"cnpj" varchar(14),
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by" varchar(128),
	"archive_reason" text,
	CONSTRAINT "chk_client_person_type" CHECK ("clients"."person_type" IN ('individual', 'legal_entity')),
	CONSTRAINT "chk_client_status" CHECK ("clients"."status" IN ('prospect', 'active', 'former')),
	CONSTRAINT "chk_client_individual_fields" CHECK (("clients"."person_type" = 'individual' AND "clients"."name" IS NOT NULL AND "clients"."company_name" IS NULL AND "clients"."trade_name" IS NULL AND "clients"."cnpj" IS NULL) OR ("clients"."person_type" = 'legal_entity')),
	CONSTRAINT "chk_client_legal_entity_fields" CHECK (("clients"."person_type" = 'legal_entity' AND "clients"."company_name" IS NOT NULL AND "clients"."name" IS NULL AND "clients"."birth_date" IS NULL AND "clients"."cpf" IS NULL) OR ("clients"."person_type" = 'individual')),
	CONSTRAINT "chk_client_cpf_format" CHECK ("clients"."cpf" IS NULL OR "clients"."cpf" ~ '^[0-9]{11}$'),
	CONSTRAINT "chk_client_cnpj_format" CHECK ("clients"."cnpj" IS NULL OR "clients"."cnpj" ~ '^[0-9]{14}$')
);
--> statement-breakpoint
CREATE TABLE "audit_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" varchar(128) NOT NULL,
	"action" varchar(50) NOT NULL,
	"entity_type" varchar(50) DEFAULT 'client' NOT NULL,
	"entity_id" uuid NOT NULL,
	"correlation_id" uuid NOT NULL,
	"affected_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "client_addresses" ADD CONSTRAINT "client_addresses_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_contacts" ADD CONSTRAINT "client_contacts_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "client_addresses_client_id_idx" ON "client_addresses" USING btree ("client_id");--> statement-breakpoint
CREATE UNIQUE INDEX "client_addresses_primary_idx" ON "client_addresses" USING btree ("client_id") WHERE "client_addresses"."is_primary" = true;--> statement-breakpoint
CREATE INDEX "client_contacts_client_id_idx" ON "client_contacts" USING btree ("client_id");--> statement-breakpoint
CREATE UNIQUE INDEX "client_contacts_primary_per_type_idx" ON "client_contacts" USING btree ("client_id","type") WHERE "client_contacts"."is_primary" = true;--> statement-breakpoint
CREATE UNIQUE INDEX "clients_cpf_unique_idx" ON "clients" USING btree ("cpf") WHERE "clients"."cpf" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "clients_cnpj_unique_idx" ON "clients" USING btree ("cnpj") WHERE "clients"."cnpj" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "clients_status_type_created_idx" ON "clients" USING btree ("status","person_type","created_at");--> statement-breakpoint
CREATE INDEX "clients_archived_at_idx" ON "clients" USING btree ("archived_at");--> statement-breakpoint
CREATE INDEX "audit_events_entity_idx" ON "audit_events" USING btree ("entity_type","entity_id","created_at");--> statement-breakpoint
CREATE INDEX "audit_events_correlation_id_idx" ON "audit_events" USING btree ("correlation_id");--> statement-breakpoint
CREATE INDEX "audit_events_actor_created_idx" ON "audit_events" USING btree ("actor_id","created_at");