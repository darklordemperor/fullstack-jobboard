<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('private_file_scans', function (Blueprint $table): void {
            $table->string('path')->primary();
            $table->string('status', 16);
            $table->string('sha256', 64);
            $table->timestamp('retry_at')->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('private_file_scans');
    }
};
