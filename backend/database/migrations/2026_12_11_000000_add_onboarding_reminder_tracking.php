<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('onboarding_tasks', function (Blueprint $table): void {
            $table->timestamp('reminded_at')->nullable();
            $table->index(['reminded_at', 'completed_at', 'due_on'], 'onboarding_pending_reminders');
        });
    }

    public function down(): void
    {
        Schema::table('onboarding_tasks', function (Blueprint $table): void {
            $table->dropIndex('onboarding_pending_reminders');
            $table->dropColumn('reminded_at');
        });
    }
};
