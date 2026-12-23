<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('application_message_attachments', function (Blueprint $table): void {
            $table->foreignId('message_id')->primary()->constrained('application_messages')->cascadeOnDelete();
            $table->string('path')->unique();
            $table->string('original_name', 200);
            $table->unsignedInteger('size');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('application_message_attachments');
    }
};
