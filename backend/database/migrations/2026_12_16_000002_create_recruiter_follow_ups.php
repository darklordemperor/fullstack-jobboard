<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('recruiter_follow_ups', function (Blueprint $table) {
            $table->id();
            $table->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('recruiter_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('application_id')->constrained('job_applications')->cascadeOnDelete();
            $table->string('task', 240);
            $table->string('priority', 10);
            $table->dateTime('due_at');
            $table->dateTime('completed_at')->nullable();
            $table->index(['recruiter_id', 'owner_id', 'completed_at', 'due_at'], 'personal_follow_ups');
            $table->index(['completed_at', 'due_at'], 'pending_follow_ups');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('recruiter_follow_ups');
    }
};
