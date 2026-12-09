<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('interview_feedback', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('interview_id')->constrained()->cascadeOnDelete();
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('author_name');
            $table->unsignedTinyInteger('score');
            $table->text('body');
            $table->timestamp('created_at');
            $table->index(['interview_id', 'author_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('interview_feedback');
    }
};
