-- Add dedicated message_templates table matching Prisma schema (MSG91 SMS, Email, WhatsApp, In-App).
CREATE TABLE IF NOT EXISTS "message_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "template_key" VARCHAR(80) NOT NULL,
    "channel" "MessageChannel" NOT NULL,
    "locale" VARCHAR(8) NOT NULL DEFAULT 'en',
    "provider" VARCHAR(24) NOT NULL DEFAULT 'msg91',
    "external_template_id" VARCHAR(120),
    "subject" VARCHAR(180),
    "body_template" TEXT NOT NULL,
    "placeholders" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_templates_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "message_templates_channel_template_key_status_idx"
    ON "message_templates"("channel", "template_key", "status");

CREATE UNIQUE INDEX IF NOT EXISTS "message_templates_channel_template_key_locale_version_key"
    ON "message_templates"("channel", "template_key", "locale", "version");
