ALTER TABLE "audit_logs" ADD COLUMN "seq" bigserial NOT NULL;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD COLUMN "prev_hash" varchar(64);--> statement-breakpoint
ALTER TABLE "audit_logs" ADD COLUMN "chain_hash" varchar(64);--> statement-breakpoint
CREATE UNIQUE INDEX "audit_seq_idx" ON "audit_logs" USING btree ("seq");