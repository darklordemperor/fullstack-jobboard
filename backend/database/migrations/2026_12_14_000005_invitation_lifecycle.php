<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('talent_invitations', function (Blueprint $t) {
            $t->string('status', 12)->default('expired');
            $t->timestamp('invited_at')->nullable();
            $t->timestamp('responded_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('talent_invitations', fn (Blueprint $t) => $t->dropColumn(['status', 'invited_at', 'responded_at']));
    }
};
