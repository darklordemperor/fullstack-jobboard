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
        Schema::create('career_profiles', function (Blueprint $table): void {
            $table->foreignId('jobseeker_id')->primary()->constrained('users')->cascadeOnDelete();
            $table->json('details');
        });

        Schema::table('job_application_drafts', function (Blueprint $table): void {
            $table->json('career_profile')->nullable();
        });

        Schema::table('job_applications', function (Blueprint $table): void {
            $table->json('career_profile')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('job_applications', function (Blueprint $table): void {
            $table->dropColumn('career_profile');
        });

        Schema::table('job_application_drafts', function (Blueprint $table): void {
            $table->dropColumn('career_profile');
        });

        Schema::dropIfExists('career_profiles');
    }
};
