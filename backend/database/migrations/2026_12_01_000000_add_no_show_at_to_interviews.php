<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('interviews', function (Blueprint $table): void {
            $table->timestamp('no_show_at')->nullable();
        });
    }

    public function down(): void
    {
        DB::table('interviews')->where('status', 'no_show')->update([
            'status' => 'cancelled',
            'cancelled_at' => DB::raw('no_show_at'),
        ]);

        Schema::table('interviews', function (Blueprint $table): void {
            $table->dropColumn('no_show_at');
        });
    }
};
