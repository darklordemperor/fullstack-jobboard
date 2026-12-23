<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('interview_choices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_listing_id')->constrained()->cascadeOnDelete();
            $table->dateTime('starts_at');
            $table->unsignedSmallInteger('minutes');
            $table->string('location');
            $table->foreignId('interview_id')->nullable()->constrained()->cascadeOnDelete();
            $table->unique(['job_listing_id', 'starts_at']);
        });
        Schema::create('interview_rubrics', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_listing_id')->constrained()->cascadeOnDelete();
            $table->json('criteria');
        });
        Schema::create('interview_scorecards', function (Blueprint $table) {
            $table->id();
            $table->foreignId('interview_id')->constrained()->cascadeOnDelete();
            $table->foreignId('rubric_id')->constrained('interview_rubrics')->cascadeOnDelete();
            $table->foreignId('author_id')->constrained('users')->cascadeOnDelete();
            $table->json('answers');
            $table->unique(['interview_id', 'rubric_id', 'author_id']);
        });
        Schema::create('offer_approvals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_application_id')->constrained()->cascadeOnDelete();
            $table->foreignId('author_id')->constrained('users')->cascadeOnDelete();
            $table->text('terms');
            $table->dateTime('expires_at')->nullable();
            $table->string('status', 16);
            $table->text('reason')->nullable();
        });
        Schema::create('onboarding_tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_application_id')->constrained()->cascadeOnDelete();
            $table->string('offer_key', 32);
            $table->string('responsible', 16);
            $table->string('title');
            $table->date('due_on');
            $table->timestamp('completed_at')->nullable();
            $table->unique(['offer_key', 'responsible']);
        });
        Schema::create('moderation_appeals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('decision_id')->unique()->constrained('job_listing_review_actions')->cascadeOnDelete();
            $table->text('statement');
            $table->timestamp('submitted_at');
            $table->string('outcome', 16)->nullable();
            $table->text('resolution')->nullable();
            $table->foreignId('reviewer_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('resolved_at')->nullable();
        });
    }

    public function down(): void
    {
        foreach (['moderation_appeals', 'onboarding_tasks', 'offer_approvals', 'interview_scorecards', 'interview_rubrics', 'interview_choices'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
