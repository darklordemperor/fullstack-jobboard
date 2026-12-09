<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('onboarding_templates', function (Blueprint $table) {
            $table->foreignId('employer_id')->primary()->constrained('users')->cascadeOnDelete();
            $table->json('tasks');
        });

        Schema::table('onboarding_tasks', function (Blueprint $table) {
            $table->unsignedTinyInteger('position')->default(0);
            $table->unique(['offer_key', 'responsible', 'position'], 'onboarding_offer_task_position');
            $table->dropUnique(['offer_key', 'responsible']);
        });
    }

    public function down(): void
    {
        // Restore the previous constraint first. It rejects rollback if custom snapshot rows require it.
        Schema::table('onboarding_tasks', function (Blueprint $table) {
            $table->unique(['offer_key', 'responsible']);
        });
        Schema::table('onboarding_tasks', function (Blueprint $table) {
            $table->dropUnique('onboarding_offer_task_position');
            $table->dropColumn('position');
        });
        Schema::dropIfExists('onboarding_templates');
    }
};
