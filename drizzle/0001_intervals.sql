CREATE TABLE "intervals_link" (
	"user_id" text PRIMARY KEY NOT NULL,
	"api_key_enc" text NOT NULL,
	"athlete_id" text DEFAULT '0' NOT NULL,
	"athlete_name" text,
	"last_sync_at" timestamp,
	"last_error" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "activity" ADD COLUMN "name" text;--> statement-breakpoint
ALTER TABLE "intervals_link" ADD CONSTRAINT "intervals_link_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;