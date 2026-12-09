<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('recruiting_team_members', function (Blueprint $table): void {
            $table->string('invitation_token_hash', 64)->nullable()->unique();
            $table->timestamp('invitation_expires_at')->nullable();
        });

        DB::table('recruiting_team_members')->where('status', 'pending')->update([
            'invitation_expires_at' => now()->addDays(7),
        ]);
    }

    public function down(): void
    {
        Schema::table('recruiting_team_members', function (Blueprint $table): void {
            $table->dropUnique(['invitation_token_hash']);
            $table->dropColumn(['invitation_token_hash', 'invitation_expires_at']);
        });
    }
};
