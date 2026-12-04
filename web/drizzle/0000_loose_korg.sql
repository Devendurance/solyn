CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chain_id" integer NOT NULL,
	"tx_hash" text NOT NULL,
	"log_index" integer NOT NULL,
	"block_number" bigint NOT NULL,
	"block_timestamp" timestamp with time zone,
	"contract_address" text NOT NULL,
	"event_name" text NOT NULL,
	"target_id" text,
	"payload" jsonb NOT NULL,
	"processed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "health_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"target_id" text NOT NULL,
	"captured_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" text NOT NULL,
	"balance" numeric(78, 0) NOT NULL,
	"expiry" timestamp with time zone NOT NULL,
	"reactive_reserve" numeric(78, 0),
	"callback_reserve" numeric(78, 0),
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "indexer_state" (
	"chain_id" integer NOT NULL,
	"contract_address" text NOT NULL,
	"last_block" bigint NOT NULL,
	"last_block_hash" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "indexer_state_chain_id_contract_address_pk" PRIMARY KEY("chain_id","contract_address")
);
--> statement-breakpoint
CREATE TABLE "renewals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"target_id" text NOT NULL,
	"cycle_expiry" timestamp with time zone,
	"status" text NOT NULL,
	"reason" text,
	"amount" numeric(78, 0),
	"origin_tx_hash" text,
	"reactive_tx_hash" text,
	"reactive_block" bigint,
	"callback_tx_hash" text,
	"callback_block" bigint,
	"old_expiry" timestamp with time zone,
	"new_expiry" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"confirmed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "targets" (
	"id" text PRIMARY KEY NOT NULL,
	"chain_id" integer NOT NULL,
	"vault_address" text NOT NULL,
	"target_id" text NOT NULL,
	"owner" text NOT NULL,
	"guardian" text,
	"adapter" text NOT NULL,
	"target_key" text NOT NULL,
	"kind" text NOT NULL,
	"label" text NOT NULL,
	"asset" text NOT NULL,
	"expiry" timestamp with time zone NOT NULL,
	"renewal_window" integer NOT NULL,
	"renewal_duration" integer NOT NULL,
	"min_renewal_interval" integer NOT NULL,
	"grace_period" integer NOT NULL,
	"max_cost" numeric(78, 0) NOT NULL,
	"balance" numeric(78, 0) DEFAULT '0' NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"cancelled" boolean DEFAULT false NOT NULL,
	"last_renewed_at" timestamp with time zone,
	"last_renewed_expiry" timestamp with time zone,
	"created_tx_hash" text NOT NULL,
	"created_block" bigint NOT NULL,
	"updated_block" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "health_snapshots" ADD CONSTRAINT "health_snapshots_target_id_targets_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."targets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "renewals" ADD CONSTRAINT "renewals_target_id_targets_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."targets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "events_chain_tx_log_uq" ON "events" USING btree ("chain_id","tx_hash","log_index");--> statement-breakpoint
CREATE INDEX "events_target_idx" ON "events" USING btree ("target_id");--> statement-breakpoint
CREATE INDEX "events_name_idx" ON "events" USING btree ("event_name");--> statement-breakpoint
CREATE INDEX "health_target_idx" ON "health_snapshots" USING btree ("target_id","captured_at");--> statement-breakpoint
CREATE INDEX "renewals_target_idx" ON "renewals" USING btree ("target_id","created_at");--> statement-breakpoint
CREATE INDEX "renewals_status_idx" ON "renewals" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "renewals_callback_tx_uq" ON "renewals" USING btree ("callback_tx_hash");--> statement-breakpoint
CREATE INDEX "targets_owner_idx" ON "targets" USING btree ("owner");--> statement-breakpoint
CREATE INDEX "targets_status_idx" ON "targets" USING btree ("status");--> statement-breakpoint
CREATE INDEX "targets_expiry_idx" ON "targets" USING btree ("expiry");--> statement-breakpoint
CREATE UNIQUE INDEX "targets_chain_vault_target_uq" ON "targets" USING btree ("chain_id","vault_address","target_id");