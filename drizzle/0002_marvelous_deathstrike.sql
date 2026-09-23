CREATE TABLE "case_clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"role" varchar(50) DEFAULT 'represented' NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"notes" text,
	"removed_at" timestamp with time zone,
	"removed_by" varchar(128),
	"removal_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_case_clients_removal_consistency" CHECK (("case_clients"."removed_at" IS NULL AND "case_clients"."removed_by" IS NULL AND "case_clients"."removal_reason" IS NULL) OR ("case_clients"."removed_at" IS NOT NULL AND "case_clients"."removed_by" IS NOT NULL AND "case_clients"."removal_reason" IS NOT NULL AND length(trim("case_clients"."removal_reason")) > 0))
);
--> statement-breakpoint
CREATE TABLE "case_parties" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"client_id" uuid,
	"side" varchar(20) NOT NULL,
	"procedural_role" varchar(50) NOT NULL,
	"person_type" varchar(20) NOT NULL,
	"display_name" varchar(255) NOT NULL,
	"normalized_name" varchar(255) NOT NULL,
	"document_type" varchar(10),
	"document" varchar(20),
	"notes" text,
	"removed_at" timestamp with time zone,
	"removed_by" varchar(128),
	"removal_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_case_parties_side" CHECK ("case_parties"."side" IN ('represented', 'opposing', 'third_party')),
	CONSTRAINT "chk_case_parties_person_type" CHECK ("case_parties"."person_type" IN ('individual', 'legal_entity')),
	CONSTRAINT "chk_case_parties_removal_consistency" CHECK (("case_parties"."removed_at" IS NULL AND "case_parties"."removed_by" IS NULL AND "case_parties"."removal_reason" IS NULL) OR ("case_parties"."removed_at" IS NOT NULL AND "case_parties"."removed_by" IS NOT NULL AND "case_parties"."removal_reason" IS NOT NULL AND length(trim("case_parties"."removal_reason")) > 0)),
	CONSTRAINT "chk_case_parties_client_no_document" CHECK (("case_parties"."client_id" IS NOT NULL AND "case_parties"."document" IS NULL AND "case_parties"."document_type" IS NULL) OR ("case_parties"."client_id" IS NULL)),
	CONSTRAINT "chk_case_parties_external_document_rules" CHECK (("case_parties"."client_id" IS NULL AND "case_parties"."document" IS NULL AND "case_parties"."document_type" IS NULL) OR ("case_parties"."client_id" IS NULL AND "case_parties"."person_type" = 'individual' AND "case_parties"."document_type" = 'cpf' AND "case_parties"."document" ~ '^[0-9]{11}$') OR ("case_parties"."client_id" IS NULL AND "case_parties"."person_type" = 'legal_entity' AND "case_parties"."document_type" = 'cnpj' AND "case_parties"."document" ~ '^[0-9]{14}$'))
);
--> statement-breakpoint
CREATE TABLE "legal_cases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_type" varchar(30) NOT NULL,
	"status" varchar(20) DEFAULT 'intake' NOT NULL,
	"phase" varchar(50),
	"legal_area" varchar(50) NOT NULL,
	"title" varchar(255) NOT NULL,
	"summary" text,
	"case_class" varchar(100),
	"matter_subject" varchar(255),
	"numbering_system" varchar(20),
	"process_number" varchar(50),
	"normalized_process_number" varchar(50),
	"authority_name" varchar(150),
	"authority_unit" varchar(150),
	"district" varchar(100),
	"state" varchar(2),
	"city" varchar(100),
	"jurisdiction_level" varchar(30),
	"administrative_sphere" varchar(20),
	"case_value" numeric(15, 2),
	"currency" varchar(3) DEFAULT 'BRL' NOT NULL,
	"court_secrecy" boolean DEFAULT false NOT NULL,
	"access_classification" varchar(20) DEFAULT 'standard' NOT NULL,
	"responsible_user_id" varchar(128),
	"source" varchar(30) DEFAULT 'manual' NOT NULL,
	"opened_at" date DEFAULT CURRENT_DATE NOT NULL,
	"filed_at" date,
	"closed_at" date,
	"archived_at" timestamp with time zone,
	"archived_by" varchar(128),
	"archive_reason" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_legal_cases_type" CHECK ("legal_cases"."case_type" IN ('judicial', 'administrative', 'extrajudicial')),
	CONSTRAINT "chk_legal_cases_status" CHECK ("legal_cases"."status" IN ('intake', 'active', 'suspended', 'closed')),
	CONSTRAINT "chk_legal_cases_access_classification" CHECK ("legal_cases"."access_classification" IN ('standard', 'restricted')),
	CONSTRAINT "chk_legal_cases_version" CHECK ("legal_cases"."version" >= 1),
	CONSTRAINT "chk_legal_cases_currency" CHECK ("legal_cases"."currency" ~ '^[A-Z]{3}$'),
	CONSTRAINT "chk_legal_cases_case_value_positive" CHECK ("legal_cases"."case_value" IS NULL OR "legal_cases"."case_value" >= 0),
	CONSTRAINT "chk_legal_cases_legal_area_format" CHECK ("legal_cases"."legal_area" ~ '^[a-z][a-z0-9_]*$'),
	CONSTRAINT "chk_legal_cases_source" CHECK ("legal_cases"."source" IN ('manual', 'import', 'publication', 'integration')),
	CONSTRAINT "chk_legal_cases_archive_consistency" CHECK (("legal_cases"."archived_at" IS NULL AND "legal_cases"."archived_by" IS NULL AND "legal_cases"."archive_reason" IS NULL) OR ("legal_cases"."archived_at" IS NOT NULL AND "legal_cases"."archived_by" IS NOT NULL AND "legal_cases"."archive_reason" IS NOT NULL AND length(trim("legal_cases"."archive_reason")) > 0)),
	CONSTRAINT "chk_legal_cases_process_symmetry" CHECK (("legal_cases"."process_number" IS NULL AND "legal_cases"."normalized_process_number" IS NULL AND "legal_cases"."numbering_system" IS NULL) OR ("legal_cases"."process_number" IS NOT NULL AND "legal_cases"."normalized_process_number" IS NOT NULL AND "legal_cases"."numbering_system" IS NOT NULL)),
	CONSTRAINT "chk_legal_cases_numbering_system" CHECK ("legal_cases"."numbering_system" IS NULL OR "legal_cases"."numbering_system" IN ('cnj', 'administrative', 'other')),
	CONSTRAINT "chk_legal_cases_cnj_rules" CHECK (("legal_cases"."numbering_system" = 'cnj' AND "legal_cases"."case_type" = 'judicial' AND "legal_cases"."normalized_process_number" ~ '^[0-9]{20}$') OR ("legal_cases"."numbering_system" IS NULL OR "legal_cases"."numbering_system" <> 'cnj')),
	CONSTRAINT "chk_legal_cases_admin_rules" CHECK (("legal_cases"."numbering_system" = 'administrative' AND "legal_cases"."case_type" = 'administrative') OR ("legal_cases"."numbering_system" IS NULL OR "legal_cases"."numbering_system" <> 'administrative'))
);
--> statement-breakpoint
ALTER TABLE "case_clients" ADD CONSTRAINT "case_clients_case_id_legal_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."legal_cases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_clients" ADD CONSTRAINT "case_clients_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_parties" ADD CONSTRAINT "case_parties_case_id_legal_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."legal_cases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_parties" ADD CONSTRAINT "case_parties_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "case_clients_active_unique_idx" ON "case_clients" USING btree ("case_id","client_id") WHERE "case_clients"."removed_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "case_clients_active_primary_idx" ON "case_clients" USING btree ("case_id") WHERE "case_clients"."is_primary" = true AND "case_clients"."removed_at" IS NULL;--> statement-breakpoint
CREATE INDEX "case_clients_case_id_idx" ON "case_clients" USING btree ("case_id");--> statement-breakpoint
CREATE INDEX "case_clients_client_id_idx" ON "case_clients" USING btree ("client_id");--> statement-breakpoint
CREATE UNIQUE INDEX "case_parties_active_client_unique_idx" ON "case_parties" USING btree ("case_id","client_id","side","procedural_role") WHERE "case_parties"."client_id" IS NOT NULL AND "case_parties"."removed_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "case_parties_active_doc_unique_idx" ON "case_parties" USING btree ("case_id","document_type","document","side","procedural_role") WHERE "case_parties"."document" IS NOT NULL AND "case_parties"."removed_at" IS NULL;--> statement-breakpoint
CREATE INDEX "case_parties_case_id_idx" ON "case_parties" USING btree ("case_id");--> statement-breakpoint
CREATE INDEX "case_parties_side_idx" ON "case_parties" USING btree ("case_id","side");--> statement-breakpoint
CREATE INDEX "case_parties_client_id_idx" ON "case_parties" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "case_parties_norm_name_idx" ON "case_parties" USING btree ("normalized_name");--> statement-breakpoint
CREATE INDEX "case_parties_doc_idx" ON "case_parties" USING btree ("document") WHERE "case_parties"."document" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "legal_cases_cnj_unique_idx" ON "legal_cases" USING btree ("normalized_process_number") WHERE "legal_cases"."numbering_system" = 'cnj' AND "legal_cases"."normalized_process_number" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "legal_cases_status_created_idx" ON "legal_cases" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "legal_cases_archived_at_idx" ON "legal_cases" USING btree ("archived_at");--> statement-breakpoint
CREATE INDEX "legal_cases_type_area_idx" ON "legal_cases" USING btree ("case_type","legal_area");--> statement-breakpoint
CREATE INDEX "legal_cases_responsible_idx" ON "legal_cases" USING btree ("responsible_user_id") WHERE "legal_cases"."responsible_user_id" IS NOT NULL;