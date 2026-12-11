CREATE TABLE "resume_valuations" (
	"id" serial PRIMARY KEY NOT NULL,
	"public_id" text NOT NULL,
	"claim_hash" text NOT NULL,
	"visitor" text NOT NULL,
	"user_id" text,
	"display_name" text,
	"headline" text NOT NULL,
	"category" text,
	"level" text,
	"years" integer,
	"country" text,
	"score" integer NOT NULL,
	"value_usd" integer NOT NULL,
	"result" jsonb NOT NULL,
	"on_board" boolean DEFAULT false NOT NULL,
	"joined_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resume_valuations_public_id_unique" UNIQUE("public_id")
);
--> statement-breakpoint
ALTER TABLE "resume_valuations" ADD CONSTRAINT "resume_valuations_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "resume_valuations_board_idx" ON "resume_valuations" USING btree ("on_board","joined_at");--> statement-breakpoint
CREATE INDEX "resume_valuations_user_idx" ON "resume_valuations" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "resume_valuations_visitor_idx" ON "resume_valuations" USING btree ("visitor","created_at");