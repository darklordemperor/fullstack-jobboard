<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('talent_memberships', fn (Blueprint $t) => $t->index(['owner_id', 'id', 'expires_at', 'candidate_id'], 'pool_page_idx'));
    }

    public function down(): void
    {
        Schema::table('talent_memberships', fn (Blueprint $t) => $t->dropIndex('pool_page_idx'));
    }
};
