<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('job_applications', fn (Blueprint $t) => $t->index(['job_listing_id', 'created_at', 'id'], 'applications_cohort'));
    }

    public function down(): void
    {
        Schema::table('job_applications', fn (Blueprint $t) => $t->dropIndex('applications_cohort'));
    }
};
