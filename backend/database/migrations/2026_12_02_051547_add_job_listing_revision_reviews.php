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
        Schema::table('job_listing_review_actions', function (Blueprint $table) {
            $table->text('employer_feedback')->nullable();
        });

        Schema::create('job_listing_revisions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_listing_report_id')->constrained()->cascadeOnDelete();
            $table->foreignId('review_action_id')->nullable()->unique()->constrained('job_listing_review_actions')->cascadeOnDelete();
            $table->json('snapshot');
            $table->timestamp('submitted_at');
            $table->index(['job_listing_report_id', 'id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('job_listing_revisions');

        Schema::table('job_listing_review_actions', function (Blueprint $table) {
            $table->dropColumn('employer_feedback');
        });
    }
};
