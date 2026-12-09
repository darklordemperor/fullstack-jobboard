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
        Schema::create('job_listing_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_listing_id')->constrained()->cascadeOnDelete();
            $table->foreignId('reporter_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('category', 32);
            $table->text('details');
            $table->string('reported_title');
            $table->text('reported_description');
            $table->timestamp('created_at');
            $table->timestamp('reviewed_at')->nullable();
            $table->unique(['job_listing_id', 'reporter_id']);
            $table->index(['reviewed_at', 'id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('job_listing_reports');
    }
};
