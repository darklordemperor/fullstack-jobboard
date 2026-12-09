<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('application_messages', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('job_application_id')->constrained()->cascadeOnDelete();
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('author_name');
            $table->string('author_role', 20);
            $table->uuid('client_key');
            $table->text('body');
            $table->timestamp('created_at');
            $table->unique(['job_application_id', 'author_id', 'client_key'], 'application_message_client_key');
            $table->index(['job_application_id', 'id']);
        });

        Schema::create('application_message_reads', function (Blueprint $table): void {
            $table->foreignId('job_application_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('read_through_id');
            $table->primary(['job_application_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('application_message_reads');
        Schema::dropIfExists('application_messages');
    }
};
