<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stage_limit_history', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employer_id')->constrained('users')->cascadeOnDelete();
            $table->json('days');
            $table->dateTime('effective_at', 6);
            $table->index(['employer_id', 'effective_at']);
        });
        $connection = Schema::getConnection();
        $connection->table('stage_limit_history')->insertUsing(['employer_id', 'days', 'effective_at'], $connection->table('recruiting_stage_limits')->select('employer_id', 'days')->selectRaw('?', [now('UTC')->format('Y-m-d H:i:s.u')]));
    }

    public function down(): void
    {
        Schema::dropIfExists('stage_limit_history');
    }
};
