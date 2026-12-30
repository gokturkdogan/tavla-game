ALTER TABLE "friendships" ADD COLUMN "seen_at" timestamp with time zone;--> statement-breakpoint
-- Kabul haberinin görüldüğü an. Uygulama rolü sütun sütun yetkilidir, isteğin tarafları yine değişmez.
GRANT UPDATE ("seen_at") ON "friendships" TO "sedef_uygulama";
