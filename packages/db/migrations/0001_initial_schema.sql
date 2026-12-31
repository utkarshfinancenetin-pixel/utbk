-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('SUPER_ADMIN', 'ADMIN', 'TEAM_LEAD', 'STAFF', 'SUPPORT_AGENT', 'FINANCE_REVIEWER', 'AUDITOR', 'CUSTOMER');

-- CreateEnum
CREATE TYPE "LeadSource" AS ENUM ('WEBSITE', 'META_ADS', 'MANUAL', 'CSV_IMPORT');

-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'QUEUED', 'ASSIGNED', 'CONTACT_ATTEMPTED', 'CONTACTED', 'INTERESTED', 'CONVERTED', 'FOLLOW_UP_SCHEDULED', 'CLOSED_NOT_INTERESTED', 'UNREACHABLE', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'DOCS_REQUIRED', 'APPROVED', 'REJECTED', 'WITHDRAWN', 'CLOSED');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('REQUESTED', 'UPLOADED', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'WAITING_FOR_CUSTOMER', 'ESCALATED', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "TicketPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "StaffAvailability" AS ENUM ('AVAILABLE', 'BUSY', 'OFFLINE', 'ON_LEAVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "Visibility" AS ENUM ('INTERNAL', 'CUSTOMER');

-- CreateEnum
CREATE TYPE "MessageChannel" AS ENUM ('SMS', 'EMAIL', 'WHATSAPP', 'IN_APP');

-- CreateEnum
CREATE TYPE "OutboxStatus" AS ENUM ('PENDING', 'LEASED', 'PUBLISHED', 'FAILED', 'DLQ');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "full_name" VARCHAR(120) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'CUSTOMER',
    "roles" TEXT[] DEFAULT ARRAY['CUSTOMER']::TEXT[],
    "email" VARCHAR(254),
    "mobile" VARCHAR(20),
    "email_verified_at" TIMESTAMPTZ(6),
    "mobile_verified_at" TIMESTAMPTZ(6),
    "password_hash" TEXT,
    "mfa_enabled" BOOLEAN NOT NULL DEFAULT false,
    "mfa_secret_encrypted" TEXT,
    "city" VARCHAR(100),
    "state_code" VARCHAR(16),
    "language" VARCHAR(8) NOT NULL DEFAULT 'en',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "permissions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_system" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "refresh_token_hash" TEXT NOT NULL,
    "csrf_token_hash" TEXT NOT NULL,
    "mfa_verified" BOOLEAN NOT NULL DEFAULT false,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp_challenges" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "contact" VARCHAR(254) NOT NULL,
    "purpose" VARCHAR(24) NOT NULL,
    "otp_hash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "consumed_at" TIMESTAMPTZ(6),

    CONSTRAINT "otp_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_profiles" (
    "user_id" UUID NOT NULL,
    "team_code" VARCHAR(40),
    "availability" "StaffAvailability" NOT NULL DEFAULT 'AVAILABLE',
    "daily_quota" INTEGER NOT NULL DEFAULT 10,
    "assigned_today" INTEGER NOT NULL DEFAULT 0,
    "quota_date" DATE,
    "region_scopes" TEXT[] DEFAULT ARRAY['ALL']::TEXT[],
    "product_scopes" TEXT[] DEFAULT ARRAY['ALL']::TEXT[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "staff_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "loan_products" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" VARCHAR(64) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "min_amount_paise" BIGINT NOT NULL,
    "max_amount_paise" BIGINT NOT NULL,
    "min_tenure_months" INTEGER NOT NULL,
    "max_tenure_months" INTEGER NOT NULL,
    "rate_summary" VARCHAR(80) NOT NULL,
    "form_schema" JSONB NOT NULL DEFAULT '{}',
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "loan_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "locations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "pincode" CHAR(6) NOT NULL,
    "area_name" VARCHAR(160) NOT NULL,
    "city" VARCHAR(120) NOT NULL,
    "district" VARCHAR(120) NOT NULL,
    "state_code" VARCHAR(16) NOT NULL,
    "state_name" VARCHAR(100) NOT NULL,
    "is_serviceable" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leads" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "ref" VARCHAR(32) NOT NULL,
    "source" "LeadSource" NOT NULL DEFAULT 'WEBSITE',
    "external_id" VARCHAR(120),
    "full_name" VARCHAR(120) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "email" VARCHAR(254),
    "product_slug" VARCHAR(64),
    "requested_amount_paise" BIGINT,
    "state_code" VARCHAR(16),
    "city" VARCHAR(100),
    "assigned_staff_id" UUID,
    "status" "LeadStatus" NOT NULL DEFAULT 'NEW',
    "next_follow_up_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "applications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "ref" VARCHAR(32) NOT NULL,
    "user_id" UUID NOT NULL,
    "lead_id" UUID,
    "product_slug" VARCHAR(64) NOT NULL,
    "requested_amount_paise" BIGINT NOT NULL,
    "tenure_months" INTEGER,
    "is_draft" BOOLEAN NOT NULL DEFAULT true,
    "current_step" INTEGER NOT NULL DEFAULT 1,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'DRAFT',
    "data" JSONB NOT NULL DEFAULT '{}',
    "assigned_staff_id" UUID,
    "decision_amount_paise" BIGINT,
    "decision_note" TEXT,
    "decided_by" UUID,
    "decided_at" TIMESTAMPTZ(6),
    "submitted_at" TIMESTAMPTZ(6),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "application_id" UUID NOT NULL,
    "doc_type" VARCHAR(48) NOT NULL,
    "s3_key" TEXT,
    "mime_type" VARCHAR(80),
    "status" "DocumentStatus" NOT NULL DEFAULT 'REQUESTED',
    "review_note" TEXT,
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tasks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "assigned_staff_id" UUID NOT NULL,
    "entity_type" VARCHAR(24),
    "entity_id" UUID,
    "title" VARCHAR(180) NOT NULL,
    "priority" "TicketPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "TaskStatus" NOT NULL DEFAULT 'OPEN',
    "due_at" TIMESTAMPTZ(6) NOT NULL,
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_tickets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "ref" VARCHAR(32) NOT NULL,
    "user_id" UUID,
    "application_id" UUID,
    "assigned_staff_id" UUID,
    "category" VARCHAR(40) NOT NULL,
    "subject" VARCHAR(180) NOT NULL,
    "priority" "TicketPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "sla_due_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "ticket_id" UUID NOT NULL,
    "sender_id" UUID,
    "visibility" "Visibility" NOT NULL DEFAULT 'CUSTOMER',
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entity_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "entity_type" VARCHAR(24) NOT NULL,
    "entity_id" UUID NOT NULL,
    "event_kind" VARCHAR(32) NOT NULL,
    "visibility" "Visibility" NOT NULL DEFAULT 'INTERNAL',
    "actor_id" UUID,
    "message" TEXT,
    "meta" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "entity_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID,
    "channel" "MessageChannel" NOT NULL,
    "template_key" VARCHAR(80),
    "title" VARCHAR(180),
    "body" TEXT NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'QUEUED',
    "provider_id" VARCHAR(120),
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outbox_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_type" VARCHAR(80) NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "status" "OutboxStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "available_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "outbox_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_config" (
    "category" VARCHAR(32) NOT NULL,
    "key" VARCHAR(80) NOT NULL,
    "value" JSONB NOT NULL DEFAULT '{}',
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "system_config_pkey" PRIMARY KEY ("category","key")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_mobile_key" ON "users"("mobile");

-- CreateIndex
CREATE INDEX "users_role_is_active_idx" ON "users"("role", "is_active");

-- CreateIndex
CREATE INDEX "sessions_user_id_revoked_at_expires_at_idx" ON "sessions"("user_id", "revoked_at", "expires_at");

-- CreateIndex
CREATE INDEX "staff_profiles_is_active_availability_idx" ON "staff_profiles"("is_active", "availability");

-- CreateIndex
CREATE UNIQUE INDEX "loan_products_slug_key" ON "loan_products"("slug");

-- CreateIndex
CREATE INDEX "locations_pincode_idx" ON "locations"("pincode");

-- CreateIndex
CREATE INDEX "locations_state_code_district_city_idx" ON "locations"("state_code", "district", "city");

-- CreateIndex
CREATE UNIQUE INDEX "locations_pincode_city_area_name_key" ON "locations"("pincode", "city", "area_name");

-- CreateIndex
CREATE UNIQUE INDEX "leads_ref_key" ON "leads"("ref");

-- CreateIndex
CREATE INDEX "leads_status_assigned_staff_id_created_at_idx" ON "leads"("status", "assigned_staff_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "leads_source_external_id_key" ON "leads"("source", "external_id");

-- CreateIndex
CREATE UNIQUE INDEX "applications_ref_key" ON "applications"("ref");

-- CreateIndex
CREATE INDEX "applications_user_id_is_draft_status_idx" ON "applications"("user_id", "is_draft", "status");

-- CreateIndex
CREATE INDEX "applications_status_updated_at_idx" ON "applications"("status", "updated_at");

-- CreateIndex
CREATE INDEX "documents_application_id_status_idx" ON "documents"("application_id", "status");

-- CreateIndex
CREATE INDEX "tasks_assigned_staff_id_status_due_at_idx" ON "tasks"("assigned_staff_id", "status", "due_at");

-- CreateIndex
CREATE UNIQUE INDEX "support_tickets_ref_key" ON "support_tickets"("ref");

-- CreateIndex
CREATE INDEX "support_tickets_status_assigned_staff_id_sla_due_at_idx" ON "support_tickets"("status", "assigned_staff_id", "sla_due_at");

-- CreateIndex
CREATE INDEX "ticket_messages_ticket_id_visibility_created_at_idx" ON "ticket_messages"("ticket_id", "visibility", "created_at");

-- CreateIndex
CREATE INDEX "entity_events_entity_type_entity_id_visibility_created_at_idx" ON "entity_events"("entity_type", "entity_id", "visibility", "created_at");

-- CreateIndex
CREATE INDEX "notifications_user_id_channel_read_at_idx" ON "notifications"("user_id", "channel", "read_at");

-- CreateIndex
CREATE INDEX "outbox_events_status_available_at_idx" ON "outbox_events"("status", "available_at");

