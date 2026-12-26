<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('career_profiles', function (Blueprint $table): void {
            // Existing profiles stay private until their owner chooses otherwise.
            $table->string('visibility', 10)->default('private')->index();
            $table->foreignId('shared_resume_id')->nullable()->constrained('saved_resumes')->nullOnDelete();
            $table->text('search_text')->nullable();
        });

        Schema::create('profile_contacts', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('employer_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('candidate_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('job_listing_id')->constrained()->cascadeOnDelete();
            $table->string('message', 500);
            $table->timestamp('sent_at');
            $table->unique(['employer_id', 'candidate_id', 'job_listing_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('profile_contacts');
        Schema::table('career_profiles', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('shared_resume_id');
            $table->dropIndex(['visibility']);
            $table->dropColumn(['visibility', 'search_text']);
        });
    }
};
