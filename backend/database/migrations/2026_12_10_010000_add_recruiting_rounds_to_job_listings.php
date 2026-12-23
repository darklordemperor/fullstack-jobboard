<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('job_listings', function (Blueprint $table): void {
            $table->foreignId('round_root_id')->nullable()->constrained('job_listings')->nullOnDelete();
            $table->foreignId('previous_round_id')->nullable()->unique()->constrained('job_listings')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('job_listings', function (Blueprint $table): void {
            $table->dropForeign(['round_root_id']);
            $table->dropForeign(['previous_round_id']);
        });
        // SQLite cannot drop a column while an index still uses it.
        Schema::table('job_listings', function (Blueprint $table): void {
            $table->dropUnique(['previous_round_id']);
        });
        Schema::table('job_listings', function (Blueprint $table): void {
            $table->dropColumn(['round_root_id', 'previous_round_id']);
        });
    }
};
