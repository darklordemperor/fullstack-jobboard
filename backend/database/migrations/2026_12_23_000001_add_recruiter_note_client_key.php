<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('recruiter_notes', function (Blueprint $table): void {
            $table->uuid('client_key')->nullable();
            $table->unique(['job_application_id', 'author_id', 'client_key'], 'recruiter_note_client_key');
        });
    }

    public function down(): void
    {
        Schema::table('recruiter_notes', function (Blueprint $table): void {
            $table->dropUnique('recruiter_note_client_key');
        });
        Schema::table('recruiter_notes', function (Blueprint $table): void {
            $table->dropColumn('client_key');
        });
    }
};
