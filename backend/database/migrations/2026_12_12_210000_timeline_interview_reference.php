<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('job_application_timeline_events', fn (Blueprint $t) => $t->foreignId('interview_id')->nullable()->constrained('interviews')->nullOnDelete());
    }

    public function down(): void
    {
        Schema::table('job_application_timeline_events', fn (Blueprint $t) => $t->dropConstrainedForeignId('interview_id'));
    }
};
