<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('interview_scorecards', fn (Blueprint $t) => $t->json('revisions')->nullable());
    }

    public function down(): void
    {
        Schema::table('interview_scorecards', fn (Blueprint $t) => $t->dropColumn('revisions'));
    }
};
