<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('interviews', function (Blueprint $table) {
            Schema::table('interviews', function (Blueprint $table): void {
                $table->unsignedInteger('calendar_sequence')->default(0);
                $table->json('previous_slot')->nullable();
            });
            DB::table('interviews')->whereIn('status', ['cancelled', 'declined'])->update(['calendar_sequence' => 1]);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('interviews', function (Blueprint $table) {
            Schema::table('interviews', function (Blueprint $table): void {
                $table->dropColumn(['calendar_sequence', 'previous_slot']);
            });
        });
    }
};
