<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('application_assignments', function (Blueprint $t) {
            $t->id();
            $t->foreignId('application_id')->constrained('job_applications')->cascadeOnDelete();
            $t->unsignedBigInteger('from_id')->nullable();
            $t->unsignedBigInteger('to_id')->nullable();
            $t->unsignedBigInteger('actor_id');
            $t->string('reason');
            $t->dateTime('assigned_at', 6);
            $t->index(['application_id', 'assigned_at']);
        });
        Schema::create('application_stage_owners', function (Blueprint $t) {
            $t->foreignId('event_id')->primary()->constrained('job_application_timeline_events')->cascadeOnDelete();
            $t->unsignedBigInteger('recruiter_id')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('application_stage_owners');
        Schema::dropIfExists('application_assignments');
    }
};
