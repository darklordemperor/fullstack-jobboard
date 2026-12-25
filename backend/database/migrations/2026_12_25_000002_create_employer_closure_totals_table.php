<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Monthly sums only: a row must never point to one employer. */
    public function up(): void
    {
        Schema::create('employer_closure_totals', function (Blueprint $table): void {
            $table->char('month', 7);
            $table->string('reason', 32);
            foreach (['accounts', 'team_members', 'score_count', 'score_sum', 'talent_pool', 'templates', 'draft_listings'] as $sum) {
                $table->unsignedBigInteger($sum)->default(0);
            }
            $table->primary(['month', 'reason']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('employer_closure_totals');
    }
};
