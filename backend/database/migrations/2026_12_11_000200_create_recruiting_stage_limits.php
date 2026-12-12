<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('recruiting_stage_limits', function (Blueprint $table): void {
            $table->foreignId('employer_id')->primary()->constrained('users')->cascadeOnDelete();
            $table->json('days');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('recruiting_stage_limits');
    }
};
