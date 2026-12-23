<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('job_listings', fn (Blueprint $t) => $t->index(['status', 'moderation_hidden_at', 'published_at', 'id'], 'ranking_candidates'));
    }

    public function down(): void
    {
        Schema::table('job_listings', fn (Blueprint $t) => $t->dropIndex('ranking_candidates'));
    }
};
