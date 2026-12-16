CREATE TABLE IF NOT EXISTS `saves` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `slot` integer NOT NULL,
  `name` text NOT NULL,
  `seed` text NOT NULL,
  `auto` integer DEFAULT 0 NOT NULL,
  `adult_mode` integer DEFAULT 1 NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  `play_minutes` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `players` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `save_id` integer NOT NULL,
  `name` text NOT NULL,
  `gender` text NOT NULL,
  `age` integer DEFAULT 22 NOT NULL,
  `background` text DEFAULT '' NOT NULL,
  `money` integer DEFAULT 1200 NOT NULL,
  `energy` integer DEFAULT 80 NOT NULL,
  `satiety` integer DEFAULT 70 NOT NULL,
  `mood` integer DEFAULT 60 NOT NULL,
  `health` integer DEFAULT 100 NOT NULL,
  `knowledge` integer DEFAULT 30 NOT NULL,
  `charm` integer DEFAULT 40 NOT NULL,
  `physique` integer DEFAULT 50 NOT NULL,
  `agility` integer DEFAULT 50 NOT NULL,
  `nerve` integer DEFAULT 50 NOT NULL,
  `reputation` integer DEFAULT 0 NOT NULL,
  `housing_id` text,
  `home_scene_id` text,
  `current_scene_id` text DEFAULT 'scene_oldtown_street' NOT NULL,
  `game_minute` integer DEFAULT 0 NOT NULL,
  `flags` text DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `npc_states` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `save_id` integer NOT NULL,
  `npc_id` text NOT NULL,
  `met` integer DEFAULT 0 NOT NULL,
  `affection` integer DEFAULT 0 NOT NULL,
  `trust` integer DEFAULT 0 NOT NULL,
  `familiarity` integer DEFAULT 0 NOT NULL,
  `flags` text DEFAULT '{}' NOT NULL,
  `known_info` text DEFAULT '[]' NOT NULL,
  `last_talk_day` integer,
  `talk_count_today` integer DEFAULT 0 NOT NULL,
  `updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `npc_states_save_npc_idx` ON `npc_states` (`save_id`, `npc_id`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `scene_states` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `save_id` integer NOT NULL,
  `scene_id` text NOT NULL,
  `visited` integer DEFAULT 0 NOT NULL,
  `unlocked` integer DEFAULT 1 NOT NULL,
  `last_entered_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `scene_states_save_scene_idx` ON `scene_states` (`save_id`, `scene_id`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `assets` (
  `asset_id` text PRIMARY KEY NOT NULL,
  `source` text DEFAULT 'relay' NOT NULL,
  `blob_key` text,
  `preview_key` text,
  `thumb_key` text,
  `width` integer,
  `height` integer,
  `status` text DEFAULT 'ready' NOT NULL,
  `prompt` text,
  `version` integer DEFAULT 1 NOT NULL,
  `request_id` text,
  `updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `messages` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `save_id` integer NOT NULL,
  `npc_id` text NOT NULL,
  `channel` text DEFAULT 'face' NOT NULL,
  `role` text NOT NULL,
  `text` text NOT NULL,
  `round` integer DEFAULT 1 NOT NULL,
  `effects_json` text DEFAULT '{}' NOT NULL,
  `created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `inventory` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `save_id` integer NOT NULL,
  `item_id` text NOT NULL,
  `qty` integer DEFAULT 1 NOT NULL,
  `meta_json` text DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `player_schedule` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `save_id` integer NOT NULL,
  `day` integer NOT NULL,
  `start_min` integer NOT NULL,
  `end_min` integer NOT NULL,
  `kind` text NOT NULL,
  `title` text NOT NULL,
  `npc_id` text,
  `scene_id` text,
  `status` text DEFAULT 'planned' NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `vehicles` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `save_id` integer NOT NULL,
  `kind` text NOT NULL,
  `name` text NOT NULL,
  `purchase_price` integer DEFAULT 0 NOT NULL,
  `condition` integer DEFAULT 100 NOT NULL,
  `battery_or_fuel` integer DEFAULT 100 NOT NULL,
  `loan_id` integer,
  `insured_until` integer,
  `created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `loans` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `save_id` integer NOT NULL,
  `kind` text NOT NULL,
  `principal` integer NOT NULL,
  `remaining` integer NOT NULL,
  `annual_rate` integer DEFAULT 6 NOT NULL,
  `months` integer NOT NULL,
  `monthly_payment` integer NOT NULL,
  `due_day` integer DEFAULT 10 NOT NULL,
  `status` text DEFAULT 'active' NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `bills` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `save_id` integer NOT NULL,
  `kind` text NOT NULL,
  `amount` integer NOT NULL,
  `due_game_day` integer NOT NULL,
  `status` text DEFAULT 'pending' NOT NULL,
  `auto_pay` integer DEFAULT 1 NOT NULL,
  `paid_at` integer
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `event_log` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `save_id` integer NOT NULL,
  `game_minute` integer NOT NULL,
  `type` text NOT NULL,
  `text` text NOT NULL,
  `data_json` text DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `save_id` integer NOT NULL,
  `kind` text NOT NULL,
  `target` text,
  `text` text NOT NULL,
  `read` integer DEFAULT 0 NOT NULL,
  `created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `ai_requests` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `kind` text NOT NULL,
  `save_id` integer,
  `payload` text NOT NULL,
  `status` text DEFAULT 'pending' NOT NULL,
  `result` text,
  `idempotency_key` text,
  `error` text,
  `created_at` integer NOT NULL,
  `claimed_at` integer,
  `done_at` integer
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `ai_effect_ledger` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `save_id` integer NOT NULL,
  `request_id` integer NOT NULL,
  `npc_id` text,
  `field` text NOT NULL,
  `before` integer NOT NULL,
  `proposed` integer NOT NULL,
  `applied` integer NOT NULL,
  `reason` text,
  `created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `story_sessions` (
  `id` text PRIMARY KEY NOT NULL,
  `save_id` integer NOT NULL,
  `npc_id` text NOT NULL,
  `district_id` text NOT NULL,
  `scene_id` text NOT NULL,
  `anchor_id` text NOT NULL,
  `status` text DEFAULT 'open' NOT NULL,
  `state_json` text NOT NULL,
  `summary` text DEFAULT '' NOT NULL,
  `started_minute` integer NOT NULL,
  `ended_minute` integer,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `story_turns` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `session_id` text NOT NULL,
  `turn_no` integer NOT NULL,
  `player_text` text NOT NULL,
  `parsed_json` text DEFAULT '{}' NOT NULL,
  `chance` integer,
  `roll` integer,
  `tier` text,
  `effects_json` text DEFAULT '[]' NOT NULL,
  `deltas_json` text DEFAULT '[]' NOT NULL,
  `template_pages_json` text DEFAULT '[]' NOT NULL,
  `ai_pages_json` text,
  `pages_source` text DEFAULT 'template' NOT NULL,
  `minute_before` integer NOT NULL,
  `minute_after` integer NOT NULL,
  `created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `story_turns_session_idx` ON `story_turns` (`session_id`, `turn_no`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `npc_memories` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `save_id` integer NOT NULL,
  `npc_id` text NOT NULL,
  `kind` text NOT NULL,
  `text` text NOT NULL,
  `facts_json` text DEFAULT '{}' NOT NULL,
  `awareness` text DEFAULT 'full' NOT NULL,
  `importance` integer DEFAULT 2 NOT NULL,
  `day` integer NOT NULL,
  `minute` integer NOT NULL,
  `scene_id` text NOT NULL,
  `source_turn_id` integer,
  `created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `npc_memories_npc_idx` ON `npc_memories` (`save_id`, `npc_id`, `importance`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `police_cases` (
  `id` text PRIMARY KEY NOT NULL,
  `save_id` integer NOT NULL,
  `district_id` text NOT NULL,
  `kind` text NOT NULL,
  `label` text NOT NULL,
  `severity` integer NOT NULL,
  `tier` text NOT NULL,
  `status` text NOT NULL,
  `reported` integer DEFAULT 0 NOT NULL,
  `reported_by` text,
  `accepted` integer DEFAULT 0 NOT NULL,
  `evidence` integer DEFAULT 0 NOT NULL,
  `progress` integer DEFAULT 0 NOT NULL,
  `assigned_today` integer DEFAULT 0 NOT NULL,
  `crime_json` text NOT NULL,
  `created_at_minute` integer NOT NULL,
  `last_updated_minute` integer NOT NULL,
  `solved_at_minute` integer,
  `note` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `police_cases_district_idx` ON `police_cases` (`save_id`, `district_id`, `status`);
