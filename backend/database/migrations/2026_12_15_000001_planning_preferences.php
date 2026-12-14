<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('planning_preferences', function (Blueprint $t) {
            $t->foreignId('user_id')->primary()->constrained()->cascadeOnDelete();
            $t->json('weights')->nullable();
            $t->json('calendar')->nullable();
            $t->unsignedInteger('version');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('planning_preferences');
    }
};
