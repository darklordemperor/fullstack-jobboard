<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('moderation_triage', function (Blueprint $table): void {
            $table->string('kind', 12);
            $table->unsignedBigInteger('case_id');
            $table->foreignId('reviewer_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('priority', 12);
            $table->date('due_on')->nullable();
            $table->primary(['kind', 'case_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('moderation_triage');
    }
};
