CREATE TABLE "daily_claims" (
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"streak" integer NOT NULL,
	"gold" integer NOT NULL,
	"item_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_claims_user_id_day_pk" PRIMARY KEY("user_id","day"),
	CONSTRAINT "daily_claims_streak_check" CHECK ("daily_claims"."streak" > 0),
	CONSTRAINT "daily_claims_gold_check" CHECK ("daily_claims"."gold" > 0)
);
--> statement-breakpoint
ALTER TABLE "daily_claims" ADD CONSTRAINT "daily_claims_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_claims" ADD CONSTRAINT "daily_claims_item_fkey" FOREIGN KEY ("user_id","item_id") REFERENCES "public"."owned_items"("user_id","item_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Açılan sandık değişmez ve silinmez: seri ve günde bir hediye bu satırlara dayanır.
GRANT SELECT, INSERT ON "daily_claims" TO "sedef_uygulama";
