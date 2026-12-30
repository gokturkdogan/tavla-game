CREATE TABLE "push_devices" (
	"session_id" text PRIMARY KEY NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "push_devices_endpoint_unique" UNIQUE("endpoint")
);
--> statement-breakpoint
ALTER TABLE "push_devices" ADD CONSTRAINT "push_devices_session_id_auth_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."auth_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Oturum kapanınca satır kendiliğinden silinir. Cihaz başka oturuma geçerse eski kaydı silinir, sahibi değiştirilemez.
GRANT SELECT, INSERT, DELETE, UPDATE ("endpoint", "p256dh", "auth") ON "push_devices" TO "sedef_uygulama";
