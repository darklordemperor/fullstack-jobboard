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
        Schema::table('interviews', function (Blueprint $table) {
            $table->timestamp('reminded_at')->nullable();
            $table->index(['status', 'reminded_at', 'scheduled_at'], 'interviews_due_reminders_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('interviews', function (Blueprint $table) {
            $table->dropIndex('interviews_due_reminders_index');
            $table->dropColumn('reminded_at');
        });
    }
};
