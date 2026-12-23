<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement('CREATE EXTENSION IF NOT EXISTS pg_trgm');
        DB::statement('ALTER TABLE job_applications ALTER COLUMN career_profile TYPE jsonb USING career_profile::jsonb');
        DB::statement("CREATE INDEX application_skills_idx ON job_applications USING gin ((career_profile->>'skills') gin_trgm_ops)");
        DB::statement('CREATE INDEX invitation_order_idx ON talent_invitations (invited_at DESC NULLS LAST, membership_id DESC, listing_id DESC) INCLUDE (status)');
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement('DROP INDEX invitation_order_idx');
        DB::statement('DROP INDEX application_skills_idx');
        DB::statement('ALTER TABLE job_applications ALTER COLUMN career_profile TYPE json USING career_profile::json');
        // Other tables may also depend on pg_trgm.
    }
};
