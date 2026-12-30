-- Oda artık kod yerine adıyla çağrılan tek oyuncuya da açılabilir. Eski odaların hepsi kodludur, kısıtlar onları da kapsar.
ALTER TABLE "rooms" ALTER COLUMN "code_hash" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "rooms" ADD COLUMN "guest_id" text;--> statement-breakpoint
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_guest_id_auth_users_id_fk" FOREIGN KEY ("guest_id") REFERENCES "public"."auth_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rooms_guest_idx" ON "rooms" USING btree ("guest_id") WHERE "rooms"."status" = 'active';--> statement-breakpoint
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_entry_check" CHECK (num_nonnulls("rooms"."code_hash", "rooms"."guest_id") = 1);--> statement-breakpoint
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_guest_check" CHECK ("rooms"."guest_id" <> "rooms"."owner_id");