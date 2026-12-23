<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('recruiting_sla_deliveries', function (Blueprint $table): void {
            $table->foreignId('application_id')->constrained('job_applications')->cascadeOnDelete();
            $table->foreignId('recruiter_id')->constrained('users')->cascadeOnDelete();
            $table->string('stage', 16);
            $table->dateTime('entered_at', 6);
            $table->string('event', 12);
            $table->primary(['application_id', 'recruiter_id', 'stage', 'entered_at', 'event'], 'recruiting_sla_delivery_key');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('recruiting_sla_deliveries');
    }
};
