ALTER TABLE "planned_session" ADD COLUMN "structure" jsonb;--> statement-breakpoint
ALTER TABLE "planned_session" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "runner_profile" ADD COLUMN "advanced" boolean DEFAULT false NOT NULL;