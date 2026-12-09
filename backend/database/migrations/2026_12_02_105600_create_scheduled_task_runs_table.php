<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('scheduled_task_runs', function (Blueprint $table): void {
            $table->id();
            $table->string('command', 80);
            $table->timestamp('started_at')->index();
            $table->timestamp('completed_at')->nullable();
            $table->unsignedInteger('processed')->nullable();
            $table->unsignedInteger('failed')->nullable();
            $table->string('status', 16);
            $table->index(['command', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('scheduled_task_runs');
    }
};
