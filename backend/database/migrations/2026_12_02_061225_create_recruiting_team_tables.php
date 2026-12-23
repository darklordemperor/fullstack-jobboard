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
        Schema::create('recruiting_team_members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('member_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('invited_email');
            $table->boolean('manage_listings');
            $table->boolean('manage_applications');
            $table->string('status', 16);
            $table->timestamps();
            $table->unique(['owner_id', 'invited_email']);
            $table->unique(['owner_id', 'member_id']);
            $table->index(['invited_email', 'status']);
        });

        Schema::create('recruiting_team_activity', function (Blueprint $table) {
            $table->id();
            $table->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('actor_name');
            $table->string('action');
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->timestamp('created_at');
            $table->index(['owner_id', 'id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('recruiting_team_activity');
        Schema::dropIfExists('recruiting_team_members');
    }
};
