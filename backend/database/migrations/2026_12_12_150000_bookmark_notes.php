<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('saved_job_listings', function (Blueprint $t) {
            $t->text('note')->nullable();
            $t->string('priority', 10)->default('normal');
        });
    }

    public function down(): void
    {
        Schema::table('saved_job_listings', fn (Blueprint $t) => $t->dropColumn(['note', 'priority']));
    }
};
