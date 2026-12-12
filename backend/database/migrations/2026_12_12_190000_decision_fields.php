<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('assignment_decisions', function (Blueprint $t) {
            $t->string('code', 32)->nullable();
            $t->unsignedBigInteger('recruiter_id')->nullable();
            $t->unsignedInteger('active_count')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('assignment_decisions', fn (Blueprint $t) => $t->dropColumn(['code', 'recruiter_id', 'active_count']));
    }
};
