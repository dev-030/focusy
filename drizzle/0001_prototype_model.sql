CREATE TYPE "public"."block_origin" AS ENUM('auto', 'manual');--> statement-breakpoint
CREATE TYPE "public"."block_status" AS ENUM('planned', 'done', 'missed');--> statement-breakpoint
CREATE TYPE "public"."block_type" AS ENUM('task', 'shift', 'break');--> statement-breakpoint
ALTER TYPE "public"."task_status" ADD VALUE 'archived';--> statement-breakpoint
CREATE TABLE "blocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"task_id" uuid,
	"type" "block_type" DEFAULT 'task' NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone NOT NULL,
	"origin" "block_origin" DEFAULT 'manual' NOT NULL,
	"locked" boolean DEFAULT false NOT NULL,
	"status" "block_status" DEFAULT 'planned' NOT NULL,
	"worked_minutes" integer,
	"adhoc" boolean DEFAULT false NOT NULL,
	"moved_from" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "day_plans" (
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	"rank" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "day_plans_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
ALTER TABLE "tasks" ALTER COLUMN "important" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "tasks" ALTER COLUMN "important" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "tasks" ALTER COLUMN "urgent" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "tasks" ALTER COLUMN "urgent" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "one_thing" ADD COLUMN "purpose" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "one_thing" ADD COLUMN "start_time" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "one_thing" ADD COLUMN "end_time" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "one_thing" ADD COLUMN "status" text DEFAULT 'ns' NOT NULL;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "scheduled_date" date;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "plan" jsonb;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "settings" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "work_logs" ADD COLUMN "block_id" uuid;--> statement-breakpoint
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "day_plans" ADD CONSTRAINT "day_plans_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "blocks_user_start_idx" ON "blocks" USING btree ("user_id","start_at");--> statement-breakpoint
CREATE INDEX "blocks_task_idx" ON "blocks" USING btree ("task_id");--> statement-breakpoint
ALTER TABLE "work_logs" ADD CONSTRAINT "work_logs_block_id_blocks_id_fk" FOREIGN KEY ("block_id") REFERENCES "public"."blocks"("id") ON DELETE set null ON UPDATE no action;