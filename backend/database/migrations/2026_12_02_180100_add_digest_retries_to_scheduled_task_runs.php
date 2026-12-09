<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('scheduled_task_runs', function (Blueprint $table): void {
            $table->unsignedBigInteger('retry_of_id')->nullable()->unique();
            $table->unsignedBigInteger('requested_by_id')->nullable();
            $table->string('requested_by_name')->nullable();
            $table->timestamp('digest_cutoff_at')->nullable();
            $table->json('digest_search_ids')->nullable();
            $table->unsignedInteger('skipped')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('scheduled_task_runs', function (Blueprint $table): void {
            $table->dropUnique(['retry_of_id']);
            $table->dropColumn(['retry_of_id', 'requested_by_id', 'requested_by_name', 'digest_cutoff_at', 'digest_search_ids', 'skipped']);
        });
    }
};
