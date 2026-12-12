<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('assignment_rules', fn (Blueprint $t) => $t->json('capacities')->nullable());
        Schema::create('assignment_decisions', function (Blueprint $t) {
            $t->foreignId('application_id')->primary()->constrained('job_applications')->cascadeOnDelete();
            $t->foreignId('employer_id')->constrained('users')->cascadeOnDelete();
            $t->string('reason');
            $t->timestamp('decided_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('assignment_decisions');
        Schema::table('assignment_rules', fn (Blueprint $t) => $t->dropColumn('capacities'));
    }
};
