<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('moderation_triage_history', function (Blueprint $table): void {
            $table->id();
            $table->string('kind', 12);
            $table->unsignedBigInteger('case_id');
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('actor_name');
            $table->json('previous_values');
            $table->json('new_values');
            $table->timestamp('changed_at');
            $table->index(['kind', 'case_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('moderation_triage_history');
    }
};
