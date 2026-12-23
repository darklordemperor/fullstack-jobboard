<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->timestamp('closed_at')->nullable();
        });
        Schema::create('candidate_resume_purges', function (Blueprint $table): void {
            $table->id();
            $table->string('path')->unique();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('candidate_resume_purges');
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn('closed_at');
        });
    }
};
