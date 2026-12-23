<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('recruiting_campaign_events', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('job_listing_id')->constrained()->cascadeOnDelete();
            $table->string('campaign', 65);
            $table->uuid('visit_key');
            $table->string('event', 12);
            $table->timestamp('occurred_at');
            $table->unique(['job_listing_id', 'campaign', 'visit_key', 'event'], 'recruiting_campaign_visit_event');
            $table->index(['job_listing_id', 'occurred_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('recruiting_campaign_events');
    }
};
