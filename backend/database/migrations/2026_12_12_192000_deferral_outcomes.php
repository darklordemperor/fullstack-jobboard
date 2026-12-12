<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('notification_deferrals', function (Blueprint $t) {
            $t->string('outcome', 12)->default('pending');
        });
        DB::table('notification_deferrals')->whereNotNull('processed_at')->update(['outcome' => 'processed']);
    }

    public function down(): void
    {
        Schema::table('notification_deferrals', fn (Blueprint $t) => $t->dropColumn('outcome'));
    }
};
