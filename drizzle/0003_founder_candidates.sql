CREATE TABLE "founder_candidates" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer NOT NULL,
	"name" text NOT NULL,
	"title" text,
	"linkedin_url" text,
	"twitter_url" text,
	"email" text,
	"source" text NOT NULL,
	"source_url" text NOT NULL,
	"evidence" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "companies" ADD COLUMN "founders_checked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "founder_candidates" ADD CONSTRAINT "founder_candidates_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "founder_candidates_status_idx" ON "founder_candidates" USING btree ("status","company_id");--> statement-breakpoint
CREATE UNIQUE INDEX "founder_candidates_company_name_uq" ON "founder_candidates" USING btree ("company_id","name");