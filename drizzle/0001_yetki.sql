-- Uygulamanın veri yetkisi. Rol giriş yapamaz, giriş rolü buna üye olur (docs/VERITABANI.md).
-- Yeni tablo ekleyen her migration kendi GRANT satırını da ekler.
DO $$ BEGIN
	CREATE ROLE "sedef_uygulama" NOLOGIN;
EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL;
END $$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "public" TO "sedef_uygulama";
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "auth_sessions", "auth_accounts", "auth_verifications", "auth_rate_limits", "player_slots" TO "sedef_uygulama";
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "auth_users", "profiles", "rooms", "queue_entries", "matches", "rematch_votes" TO "sedef_uygulama";
--> statement-breakpoint
-- Koltuk, olay ve makbuz yazıldıktan sonra değişmez.
GRANT SELECT, INSERT ON "match_players", "match_events", "command_receipts" TO "sedef_uygulama";
