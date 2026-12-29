CREATE TABLE "match_says" (
	"match_id" uuid NOT NULL,
	"seat" text NOT NULL,
	"say_id" text NOT NULL,
	"no" integer DEFAULT 1 NOT NULL,
	"said_at" timestamp with time zone NOT NULL,
	CONSTRAINT "match_says_pkey" PRIMARY KEY("match_id","seat"),
	CONSTRAINT "match_says_say_id_check" CHECK ("match_says"."say_id" in ('selam', 'bol-sans', 'guzel-hamle', 'ne-zar', 'sansa-bak', 'eyvah', 'dusuneyim', 'oyna', 'hizli', 'tesekkurler', 'iyi-oyundu', 'rovans', 'kahkaha', 'uzgun', 'kizgin', 'havali', 'sevgi', 'saskin', 'dusunceli', 'uykulu', 'alkis', 'ates')),
	CONSTRAINT "match_says_no_check" CHECK ("match_says"."no" > 0)
);
--> statement-breakpoint
ALTER TABLE "match_says" ADD CONSTRAINT "match_says_player_fkey" FOREIGN KEY ("match_id","seat") REFERENCES "public"."match_players"("match_id","seat") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Koltuğun son sözü aynı satırda yenilenir, silinmez.
GRANT SELECT, INSERT, UPDATE ON "match_says" TO "sedef_uygulama";
