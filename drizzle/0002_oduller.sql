CREATE TABLE "match_scores" (
	"match_id" uuid NOT NULL,
	"seat" text NOT NULL,
	"points" integer DEFAULT 0 NOT NULL,
	"gold" integer DEFAULT 0 NOT NULL,
	"doubles" integer DEFAULT 0 NOT NULL,
	"doors" integer DEFAULT 0 NOT NULL,
	"hits" integer DEFAULT 0 NOT NULL,
	"borne_off" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "match_scores_pkey" PRIMARY KEY("match_id","seat"),
	CONSTRAINT "match_scores_earnings_check" CHECK (least("match_scores"."points", "match_scores"."gold", "match_scores"."doubles", "match_scores"."doors", "match_scores"."hits", "match_scores"."borne_off") >= 0)
);
--> statement-breakpoint
CREATE TABLE "match_treats" (
	"match_id" uuid NOT NULL,
	"seat" text NOT NULL,
	"slot" smallint NOT NULL,
	"item_id" text NOT NULL,
	"price" integer NOT NULL,
	"command_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "match_treats_pkey" PRIMARY KEY("match_id","seat","slot"),
	CONSTRAINT "match_treats_command_key" UNIQUE("match_id","seat","command_id"),
	CONSTRAINT "match_treats_slot_check" CHECK ("match_treats"."slot" between 0 and 2),
	CONSTRAINT "match_treats_item_id_check" CHECK ("match_treats"."item_id" in ('cay', 'simit', 'kahve', 'cerez', 'lokum', 'limonata', 'karpuz', 'dondurma', 'baklava', 'semaver')),
	CONSTRAINT "match_treats_price_check" CHECK ("match_treats"."price" > 0)
);
--> statement-breakpoint
CREATE TABLE "owned_items" (
	"user_id" text NOT NULL,
	"item_id" text NOT NULL,
	"price" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "owned_items_pkey" PRIMARY KEY("user_id","item_id"),
	CONSTRAINT "owned_items_item_id_check" CHECK ("owned_items"."item_id" in ('hayalet', 'nazar', 'robot', 'sanskedisi', 'ahtapot', 'astronot', 'anka', 'ejder', 'cerceve-pirinc', 'cerceve-sedef', 'cerceve-neon', 'cerceve-buz', 'cerceve-alev', 'cerceve-gokkusagi', 'isim-mavi', 'isim-pembe', 'isim-yesil', 'isim-altin', 'isim-alev', 'isim-gokkusagi')),
	CONSTRAINT "owned_items_price_check" CHECK ("owned_items"."price" > 0)
);
--> statement-breakpoint
CREATE TABLE "wallets" (
	"user_id" text PRIMARY KEY NOT NULL,
	"points" integer DEFAULT 0 NOT NULL,
	"gold" integer DEFAULT 0 NOT NULL,
	"doubles" integer DEFAULT 0 NOT NULL,
	"doors" integer DEFAULT 0 NOT NULL,
	"hits" integer DEFAULT 0 NOT NULL,
	"borne_off" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wallets_gold_check" CHECK ("wallets"."gold" >= 0),
	CONSTRAINT "wallets_points_check" CHECK ("wallets"."points" >= 0)
);
--> statement-breakpoint
ALTER TABLE "profiles" DROP CONSTRAINT "profiles_avatar_id_check";--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "frame_id" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "effect_id" text;--> statement-breakpoint
ALTER TABLE "match_scores" ADD CONSTRAINT "match_scores_player_fkey" FOREIGN KEY ("match_id","seat") REFERENCES "public"."match_players"("match_id","seat") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_treats" ADD CONSTRAINT "match_treats_player_fkey" FOREIGN KEY ("match_id","seat") REFERENCES "public"."match_players"("match_id","seat") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "owned_items" ADD CONSTRAINT "owned_items_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wallets" ADD CONSTRAINT "wallets_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "wallets_points_idx" ON "wallets" USING btree ("points" DESC NULLS LAST,"user_id");--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_frame_fkey" FOREIGN KEY ("user_id","frame_id") REFERENCES "public"."owned_items"("user_id","item_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_effect_fkey" FOREIGN KEY ("user_id","effect_id") REFERENCES "public"."owned_items"("user_id","item_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_frame_id_check" CHECK ("profiles"."frame_id" in ('cerceve-pirinc', 'cerceve-sedef', 'cerceve-neon', 'cerceve-buz', 'cerceve-alev', 'cerceve-gokkusagi'));--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_effect_id_check" CHECK ("profiles"."effect_id" in ('isim-mavi', 'isim-pembe', 'isim-yesil', 'isim-altin', 'isim-alev', 'isim-gokkusagi'));--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_avatar_id_check" CHECK ("profiles"."avatar_id" in ('tilki', 'vasak', 'kuzgun', 'karaca', 'baykus', 'fok', 'kirpi', 'leylek', 'kaptan', 'bahcivan', 'muzisyen', 'ogretmen', 'usta', 'dansci', 'komsu', 'pilot', 'hayalet', 'nazar', 'robot', 'sanskedisi', 'ahtapot', 'astronot', 'anka', 'ejder'));--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "wallets", "match_scores" TO "sedef_uygulama";
--> statement-breakpoint
-- Alınan ürün ve masaya konan ikram geri alınmaz.
GRANT SELECT, INSERT ON "owned_items", "match_treats" TO "sedef_uygulama";
