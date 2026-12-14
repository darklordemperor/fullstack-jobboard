<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('talent_memberships', fn (Blueprint $t) => $t->timestamp('consented_at')->nullable());
    }

    public function down(): void
    {
        Schema::table('talent_memberships', fn (Blueprint $t) => $t->dropColumn('consented_at'));
    }
};
