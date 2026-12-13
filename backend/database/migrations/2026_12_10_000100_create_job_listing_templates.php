<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('job_listing_templates', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('employer_id')->constrained('users')->cascadeOnDelete();
            $table->string('name', 100);
            $table->json('draft');
            $table->unique(['employer_id', 'name']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('job_listing_templates');
    }
};
