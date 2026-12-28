CREATE TABLE "auth_accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth_rate_limits" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"last_request" bigint NOT NULL,
	CONSTRAINT "auth_rate_limits_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "auth_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "auth_sessions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "auth_users" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "auth_verifications" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "command_receipts" (
	"actor_id" text NOT NULL,
	"scope" text NOT NULL,
	"command_id" uuid NOT NULL,
	"body_hash" text NOT NULL,
	"result_revision" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "command_receipts_pkey" PRIMARY KEY("actor_id","scope","command_id"),
	CONSTRAINT "command_receipts_scope_check" CHECK (char_length("command_receipts"."scope") between 1 and 64),
	CONSTRAINT "command_receipts_body_hash_check" CHECK ("command_receipts"."body_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "command_receipts_revision_check" CHECK ("command_receipts"."result_revision" >= 0)
);
--> statement-breakpoint
CREATE TABLE "match_events" (
	"match_id" uuid NOT NULL,
	"revision" integer NOT NULL,
	"payload" jsonb NOT NULL,
	"type" text GENERATED ALWAYS AS ((payload ->> 'type')) STORED NOT NULL,
	"actor" text GENERATED ALWAYS AS ((payload ->> 'player')) STORED,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "match_events_pkey" PRIMARY KEY("match_id","revision"),
	CONSTRAINT "match_events_revision_check" CHECK ("match_events"."revision" >= 1),
	CONSTRAINT "match_events_type_check" CHECK ("match_events"."type" in ('opening', 'roll', 'turn', 'resign', 'timeout')),
	CONSTRAINT "match_events_actor_check" CHECK (("match_events"."type" = 'opening') = ("match_events"."actor" is null))
);
--> statement-breakpoint
CREATE TABLE "match_players" (
	"match_id" uuid NOT NULL,
	"seat" text NOT NULL,
	"user_id" text NOT NULL,
	"match_status" text DEFAULT 'active' NOT NULL,
	CONSTRAINT "match_players_pkey" PRIMARY KEY("match_id","seat"),
	CONSTRAINT "match_players_user_key" UNIQUE("match_id","user_id"),
	CONSTRAINT "match_players_status_key" UNIQUE("match_id","user_id","match_status"),
	CONSTRAINT "match_players_seat_check" CHECK ("match_players"."seat" in ('A', 'B'))
);
--> statement-breakpoint
CREATE TABLE "matches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"state" jsonb NOT NULL,
	"rules_version" smallint GENERATED ALWAYS AS (((state ->> 'v')::smallint)) STORED NOT NULL,
	"phase" text GENERATED ALWAYS AS ((state ->> 'phase')) STORED NOT NULL,
	"turn" text GENERATED ALWAYS AS ((state ->> 'player')) STORED,
	"deadline_at" timestamp with time zone,
	"winner" text,
	"win_kind" text,
	"points" smallint,
	"end_reason" text,
	"finished_at" timestamp with time zone,
	"rematch_of" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "matches_rematch_of_unique" UNIQUE("rematch_of"),
	CONSTRAINT "matches_id_status_key" UNIQUE("id","status"),
	CONSTRAINT "matches_status_check" CHECK ("matches"."status" in ('active', 'finished')),
	CONSTRAINT "matches_revision_check" CHECK ("matches"."revision" >= 0),
	CONSTRAINT "matches_phase_check" CHECK ("matches"."phase" in ('opening', 'roll', 'move', 'over')),
	CONSTRAINT "matches_turn_check" CHECK (("matches"."phase" in ('roll', 'move')) = ("matches"."turn" is not null) and ("matches"."turn" is null or "matches"."turn" in ('A', 'B'))),
	CONSTRAINT "matches_deadline_check" CHECK (("matches"."status" = 'active' and "matches"."phase" in ('roll', 'move')) = ("matches"."deadline_at" is not null)),
	CONSTRAINT "matches_result_check" CHECK (num_nonnulls("matches"."winner", "matches"."win_kind", "matches"."points", "matches"."end_reason", "matches"."finished_at") = case "matches"."status" when 'finished' then 5 else 0 end),
	CONSTRAINT "matches_winner_check" CHECK ("matches"."winner" in ('A', 'B')),
	CONSTRAINT "matches_points_check" CHECK ("matches"."points" = case "matches"."win_kind" when 'normal' then 1 when 'mars' then 2 when 'katmerli' then 3 else 0 end),
	CONSTRAINT "matches_end_reason_check" CHECK ("matches"."end_reason" in ('board', 'resign', 'timeout')),
	CONSTRAINT "matches_board_result_check" CHECK (("matches"."phase" = 'over') = ("matches"."end_reason" is not distinct from 'board') and ("matches"."phase" <> 'over' or ("matches"."state" #>> '{result,winner}' is not distinct from "matches"."winner" and "matches"."state" #>> '{result,kind}' is not distinct from "matches"."win_kind"))),
	CONSTRAINT "matches_rematch_check" CHECK ("matches"."rematch_of" <> "matches"."id")
);
--> statement-breakpoint
CREATE TABLE "player_slots" (
	"user_id" text PRIMARY KEY NOT NULL,
	"queue_entry_id" uuid,
	"room_id" uuid,
	"match_id" uuid,
	"target_status" text GENERATED ALWAYS AS ('active'::text) STORED NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_slots_target_check" CHECK (num_nonnulls("player_slots"."queue_entry_id", "player_slots"."room_id", "player_slots"."match_id") = 1)
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"display_name" text NOT NULL,
	"name_key" text NOT NULL,
	"avatar_id" text NOT NULL,
	"locale" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_name_key_unique" UNIQUE("name_key"),
	CONSTRAINT "profiles_display_name_check" CHECK (char_length("profiles"."display_name") between 3 and 20 and "profiles"."display_name" = btrim("profiles"."display_name")),
	CONSTRAINT "profiles_name_key_check" CHECK ("profiles"."name_key" <> ''),
	CONSTRAINT "profiles_avatar_id_check" CHECK ("profiles"."avatar_id" in ('tilki', 'vasak', 'kuzgun', 'karaca', 'baykus', 'fok', 'kirpi', 'leylek', 'kaptan', 'bahcivan', 'muzisyen', 'ogretmen', 'usta', 'dansci', 'komsu', 'pilot')),
	CONSTRAINT "profiles_locale_check" CHECK ("profiles"."locale" in ('tr', 'ru'))
);
--> statement-breakpoint
CREATE TABLE "queue_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"queued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"match_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "queue_entries_slot_key" UNIQUE("id","user_id","status"),
	CONSTRAINT "queue_entries_status_check" CHECK ("queue_entries"."status" in ('active', 'matched', 'closed')),
	CONSTRAINT "queue_entries_match_check" CHECK (("queue_entries"."status" = 'matched') = ("queue_entries"."match_id" is not null)),
	CONSTRAINT "queue_entries_expires_at_check" CHECK ("queue_entries"."expires_at" > "queue_entries"."queued_at")
);
--> statement-breakpoint
CREATE TABLE "rematch_votes" (
	"match_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"accepted" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rematch_votes_pkey" PRIMARY KEY("match_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"code_hash" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"match_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rooms_match_id_unique" UNIQUE("match_id"),
	CONSTRAINT "rooms_slot_key" UNIQUE("id","owner_id","status"),
	CONSTRAINT "rooms_code_hash_check" CHECK ("rooms"."code_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "rooms_status_check" CHECK ("rooms"."status" in ('active', 'matched', 'closed')),
	CONSTRAINT "rooms_match_check" CHECK (("rooms"."status" = 'matched') = ("rooms"."match_id" is not null)),
	CONSTRAINT "rooms_expires_at_check" CHECK ("rooms"."expires_at" > "rooms"."created_at")
);
--> statement-breakpoint
ALTER TABLE "auth_accounts" ADD CONSTRAINT "auth_accounts_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "command_receipts" ADD CONSTRAINT "command_receipts_actor_id_auth_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."auth_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_events" ADD CONSTRAINT "match_events_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_events" ADD CONSTRAINT "match_events_actor_fkey" FOREIGN KEY ("match_id","actor") REFERENCES "public"."match_players"("match_id","seat") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_players" ADD CONSTRAINT "match_players_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_players" ADD CONSTRAINT "match_players_match_fkey" FOREIGN KEY ("match_id","match_status") REFERENCES "public"."matches"("id","status") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_rematch_of_matches_id_fk" FOREIGN KEY ("rematch_of") REFERENCES "public"."matches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_slots" ADD CONSTRAINT "player_slots_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_slots" ADD CONSTRAINT "player_slots_queue_fkey" FOREIGN KEY ("queue_entry_id","user_id","target_status") REFERENCES "public"."queue_entries"("id","user_id","status") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_slots" ADD CONSTRAINT "player_slots_room_fkey" FOREIGN KEY ("room_id","user_id","target_status") REFERENCES "public"."rooms"("id","owner_id","status") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_slots" ADD CONSTRAINT "player_slots_match_fkey" FOREIGN KEY ("match_id","user_id","target_status") REFERENCES "public"."match_players"("match_id","user_id","match_status") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "queue_entries" ADD CONSTRAINT "queue_entries_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "queue_entries" ADD CONSTRAINT "queue_entries_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rematch_votes" ADD CONSTRAINT "rematch_votes_player_fkey" FOREIGN KEY ("match_id","user_id") REFERENCES "public"."match_players"("match_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_owner_id_auth_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."auth_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "auth_accounts_user_id_index" ON "auth_accounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "auth_sessions_user_id_index" ON "auth_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "auth_verifications_identifier_index" ON "auth_verifications" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "command_receipts_created_at_idx" ON "command_receipts" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "match_players_one_active_key" ON "match_players" USING btree ("user_id") WHERE "match_players"."match_status" = 'active';--> statement-breakpoint
CREATE INDEX "match_players_user_idx" ON "match_players" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "matches_deadline_idx" ON "matches" USING btree ("deadline_at") WHERE "matches"."status" = 'active';--> statement-breakpoint
CREATE INDEX "player_slots_match_idx" ON "player_slots" USING btree ("match_id");--> statement-breakpoint
CREATE UNIQUE INDEX "queue_entries_one_active_key" ON "queue_entries" USING btree ("user_id") WHERE "queue_entries"."status" = 'active';--> statement-breakpoint
CREATE INDEX "queue_entries_waiting_idx" ON "queue_entries" USING btree ("queued_at") WHERE "queue_entries"."status" = 'active';--> statement-breakpoint
CREATE UNIQUE INDEX "rooms_active_code_key" ON "rooms" USING btree ("code_hash") WHERE "rooms"."status" = 'active';--> statement-breakpoint
CREATE UNIQUE INDEX "rooms_one_active_key" ON "rooms" USING btree ("owner_id") WHERE "rooms"."status" = 'active';