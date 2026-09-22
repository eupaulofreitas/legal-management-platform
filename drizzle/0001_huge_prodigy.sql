CREATE TABLE "conflict_check_matches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conflict_check_id" uuid NOT NULL,
	"run_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"matched_entity_type" varchar(30) NOT NULL,
	"matched_entity_id" uuid NOT NULL,
	"client_id" uuid,
	"match_type" varchar(30) NOT NULL,
	"signal_strength" varchar(10) NOT NULL,
	"matched_field" varchar(50) NOT NULL,
	"entity_snapshot" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_match_signal_strength" CHECK ("conflict_check_matches"."signal_strength" IN ('strong', 'medium', 'weak')),
	CONSTRAINT "chk_match_type" CHECK ("conflict_check_matches"."match_type" IN ('DOCUMENT_EXACT', 'NAME_EXACT', 'CONTACT_EMAIL_EXACT', 'CONTACT_PHONE_EXACT'))
);
--> statement-breakpoint
CREATE TABLE "conflict_check_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conflict_check_id" uuid NOT NULL,
	"run_number" integer NOT NULL,
	"status" varchar(20) DEFAULT 'running' NOT NULL,
	"executed_by" varchar(128) NOT NULL,
	"match_count" integer DEFAULT 0 NOT NULL,
	"has_strong_match" boolean DEFAULT false NOT NULL,
	"error_message" text,
	"execution_duration_ms" integer,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"conclusion" varchar(45),
	"conclusion_notes" text,
	"reviewed_by" varchar(128),
	"reviewed_at" timestamp with time zone,
	CONSTRAINT "conflict_check_runs_id_check_uniq" UNIQUE("id","conflict_check_id"),
	CONSTRAINT "chk_run_number" CHECK ("conflict_check_runs"."run_number" >= 1),
	CONSTRAINT "chk_run_match_count" CHECK ("conflict_check_runs"."match_count" >= 0),
	CONSTRAINT "chk_run_duration" CHECK ("conflict_check_runs"."execution_duration_ms" IS NULL OR "conflict_check_runs"."execution_duration_ms" >= 0),
	CONSTRAINT "chk_run_status" CHECK ("conflict_check_runs"."status" IN ('running', 'completed', 'failed')),
	CONSTRAINT "chk_run_temporal_consistency" CHECK (("conflict_check_runs"."status" = 'running' AND "conflict_check_runs"."completed_at" IS NULL) OR ("conflict_check_runs"."status" IN ('completed', 'failed') AND "conflict_check_runs"."completed_at" IS NOT NULL)),
	CONSTRAINT "chk_run_conclusion" CHECK ("conflict_check_runs"."conclusion" IS NULL OR "conflict_check_runs"."conclusion" IN ('cleared', 'conflict_confirmed', 'cleared_with_reservations')),
	CONSTRAINT "chk_run_review_consistency" CHECK (("conflict_check_runs"."conclusion" IS NULL AND "conflict_check_runs"."reviewed_by" IS NULL AND "conflict_check_runs"."reviewed_at" IS NULL) OR ("conflict_check_runs"."conclusion" IS NOT NULL AND "conflict_check_runs"."status" = 'completed' AND "conflict_check_runs"."reviewed_by" IS NOT NULL AND "conflict_check_runs"."reviewed_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "conflict_check_subjects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conflict_check_id" uuid NOT NULL,
	"role" varchar(30) NOT NULL,
	"person_type" varchar(20) NOT NULL,
	"name" varchar(255) NOT NULL,
	"normalized_name" varchar(255) NOT NULL,
	"document" varchar(14),
	"document_type" varchar(10),
	"email" varchar(255),
	"normalized_email" varchar(255),
	"phone" varchar(50),
	"normalized_phone" varchar(20),
	"client_id" uuid,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conflict_check_subjects_id_check_uniq" UNIQUE("id","conflict_check_id"),
	CONSTRAINT "chk_subject_role" CHECK ("conflict_check_subjects"."role" IN ('prospective_client', 'opposing_party', 'related_party', 'other')),
	CONSTRAINT "chk_subject_person_type" CHECK ("conflict_check_subjects"."person_type" IN ('individual', 'legal_entity')),
	CONSTRAINT "chk_subject_doc_presence" CHECK (("conflict_check_subjects"."document" IS NULL AND "conflict_check_subjects"."document_type" IS NULL) OR ("conflict_check_subjects"."document" IS NOT NULL AND "conflict_check_subjects"."document_type" IS NOT NULL)),
	CONSTRAINT "chk_subject_pf_doc" CHECK (("conflict_check_subjects"."person_type" = 'individual' AND ("conflict_check_subjects"."document_type" IS NULL OR "conflict_check_subjects"."document_type" = 'cpf') AND ("conflict_check_subjects"."document" IS NULL OR "conflict_check_subjects"."document" ~ '^[0-9]{11}$')) OR ("conflict_check_subjects"."person_type" = 'legal_entity')),
	CONSTRAINT "chk_subject_pj_doc" CHECK (("conflict_check_subjects"."person_type" = 'legal_entity' AND ("conflict_check_subjects"."document_type" IS NULL OR "conflict_check_subjects"."document_type" = 'cnpj') AND ("conflict_check_subjects"."document" IS NULL OR "conflict_check_subjects"."document" ~ '^[0-9]{14}$')) OR ("conflict_check_subjects"."person_type" = 'individual'))
);
--> statement-breakpoint
CREATE TABLE "conflict_checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"matter_description" text NOT NULL,
	"status" varchar(20) DEFAULT 'draft' NOT NULL,
	"requested_by" varchar(128) NOT NULL,
	"cancelled_by" varchar(128),
	"cancelled_at" timestamp with time zone,
	"cancel_reason" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_conflict_check_status" CHECK ("conflict_checks"."status" IN ('draft', 'executing', 'pending_review', 'reviewed', 'cancelled')),
	CONSTRAINT "chk_conflict_check_version" CHECK ("conflict_checks"."version" >= 1),
	CONSTRAINT "chk_conflict_check_cancellation" CHECK (("conflict_checks"."status" = 'cancelled' AND "conflict_checks"."cancelled_by" IS NOT NULL AND "conflict_checks"."cancelled_at" IS NOT NULL AND "conflict_checks"."cancel_reason" IS NOT NULL AND length(trim("conflict_checks"."cancel_reason")) > 0) OR ("conflict_checks"."status" != 'cancelled' AND "conflict_checks"."cancelled_by" IS NULL AND "conflict_checks"."cancelled_at" IS NULL AND "conflict_checks"."cancel_reason" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "normalized_name" varchar(255);--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "normalized_company_name" varchar(255);--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "normalized_trade_name" varchar(255);--> statement-breakpoint
ALTER TABLE "conflict_check_matches" ADD CONSTRAINT "conflict_check_matches_conflict_check_id_conflict_checks_id_fk" FOREIGN KEY ("conflict_check_id") REFERENCES "public"."conflict_checks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conflict_check_matches" ADD CONSTRAINT "conflict_check_matches_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conflict_check_matches" ADD CONSTRAINT "fk_matches_run_and_check" FOREIGN KEY ("run_id","conflict_check_id") REFERENCES "public"."conflict_check_runs"("id","conflict_check_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conflict_check_matches" ADD CONSTRAINT "fk_matches_subject_and_check" FOREIGN KEY ("subject_id","conflict_check_id") REFERENCES "public"."conflict_check_subjects"("id","conflict_check_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conflict_check_runs" ADD CONSTRAINT "conflict_check_runs_conflict_check_id_conflict_checks_id_fk" FOREIGN KEY ("conflict_check_id") REFERENCES "public"."conflict_checks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conflict_check_subjects" ADD CONSTRAINT "conflict_check_subjects_conflict_check_id_conflict_checks_id_fk" FOREIGN KEY ("conflict_check_id") REFERENCES "public"."conflict_checks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conflict_check_subjects" ADD CONSTRAINT "conflict_check_subjects_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "conflict_check_matches_run_subject_dedup_idx" ON "conflict_check_matches" USING btree ("run_id","subject_id","match_type","matched_entity_type","matched_entity_id","matched_field");--> statement-breakpoint
CREATE INDEX "conflict_check_matches_run_id_idx" ON "conflict_check_matches" USING btree ("run_id");--> statement-breakpoint
CREATE INDEX "conflict_check_matches_client_id_idx" ON "conflict_check_matches" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "conflict_check_matches_signal_idx" ON "conflict_check_matches" USING btree ("signal_strength");--> statement-breakpoint
CREATE UNIQUE INDEX "conflict_check_runs_check_run_number_uniq" ON "conflict_check_runs" USING btree ("conflict_check_id","run_number");--> statement-breakpoint
CREATE INDEX "conflict_check_runs_check_run_idx" ON "conflict_check_runs" USING btree ("conflict_check_id","run_number");--> statement-breakpoint
CREATE INDEX "conflict_check_subjects_check_id_idx" ON "conflict_check_subjects" USING btree ("conflict_check_id");--> statement-breakpoint
CREATE INDEX "conflict_check_subjects_doc_idx" ON "conflict_check_subjects" USING btree ("document") WHERE "conflict_check_subjects"."document" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "conflict_check_subjects_norm_name_idx" ON "conflict_check_subjects" USING btree ("normalized_name");--> statement-breakpoint
CREATE INDEX "conflict_check_subjects_norm_email_idx" ON "conflict_check_subjects" USING btree ("normalized_email") WHERE "conflict_check_subjects"."normalized_email" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "conflict_check_subjects_norm_phone_idx" ON "conflict_check_subjects" USING btree ("normalized_phone") WHERE "conflict_check_subjects"."normalized_phone" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "conflict_checks_status_created_idx" ON "conflict_checks" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "conflict_checks_requested_by_idx" ON "conflict_checks" USING btree ("requested_by","created_at");--> statement-breakpoint
CREATE INDEX "clients_norm_name_idx" ON "clients" USING btree ("normalized_name") WHERE "clients"."normalized_name" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "clients_norm_company_name_idx" ON "clients" USING btree ("normalized_company_name") WHERE "clients"."normalized_company_name" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "clients_norm_trade_name_idx" ON "clients" USING btree ("normalized_trade_name") WHERE "clients"."normalized_trade_name" IS NOT NULL;