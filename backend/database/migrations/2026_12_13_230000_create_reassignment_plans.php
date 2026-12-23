<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reassignment_plans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
            $table->date('forecast_date');
            $table->dateTime('due_at');
            $table->json('moves');
            $table->json('excluded');
            $table->string('status')->default('pending');
            $table->dateTime('finished_at')->nullable();
            $table->index(['status', 'due_at']);
            $table->index(['owner_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reassignment_plans');
    }
};
