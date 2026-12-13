<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('resume_retention_actions', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('job_application_id')->unique()->constrained()->cascadeOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedInteger('retention_days');
            $table->timestamp('removed_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('resume_retention_actions');
    }
};
