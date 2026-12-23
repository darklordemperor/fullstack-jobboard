<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('job_listings', function (Blueprint $table) {
            Schema::table('job_listings', function (Blueprint $table): void {
                $table->json('screening_questions')->nullable();
            });
            Schema::table('job_application_drafts', function (Blueprint $table): void {
                $table->json('screening')->nullable();
            });
            Schema::table('job_applications', function (Blueprint $table): void {
                $table->json('screening_responses')->nullable();
            });
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('job_listings', function (Blueprint $table) {
            Schema::table('job_applications', function (Blueprint $table): void {
                $table->dropColumn('screening_responses');
            });
            Schema::table('job_application_drafts', function (Blueprint $table): void {
                $table->dropColumn('screening');
            });
            Schema::table('job_listings', function (Blueprint $table): void {
                $table->dropColumn('screening_questions');
            });
        });
    }
};
