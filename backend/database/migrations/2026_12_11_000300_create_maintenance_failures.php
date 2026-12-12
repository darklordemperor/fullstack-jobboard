<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('maintenance_failures', function (Blueprint $table): void {
            $table->id();
            $table->string('command', 64);
            $table->unsignedBigInteger('item_id');
            $table->timestamp('failed_at');
            $table->unique(['command', 'item_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('maintenance_failures');
    }
};
