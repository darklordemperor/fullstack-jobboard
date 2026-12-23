<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('recruiter_filter_presets', function (Blueprint $t) {
            $t->id();
            $t->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
            $t->foreignId('recruiter_id')->constrained('users')->cascadeOnDelete();
            $t->string('area', 20);
            $t->string('name', 60);
            $t->json('filters');
            $t->unique(['owner_id', 'recruiter_id', 'area', 'name'], 'recruiter_filter_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('recruiter_filter_presets');
    }
};
