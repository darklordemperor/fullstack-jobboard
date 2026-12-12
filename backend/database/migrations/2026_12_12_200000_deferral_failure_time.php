<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('notification_deferrals', fn (Blueprint $t) => $t->timestamp('failed_at')->nullable());
    }

    public function down(): void
    {
        Schema::table('notification_deferrals', fn (Blueprint $t) => $t->dropColumn('failed_at'));
    }
};
