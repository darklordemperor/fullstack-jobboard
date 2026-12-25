<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Totals per Bangkok day only: no row may say who did something. */
    public function up(): void
    {
        Schema::table('users', fn (Blueprint $table) => $table->date('last_active_on')->nullable());
        Schema::create('activity_totals', function (Blueprint $table): void {
            $table->date('day');
            $table->string('role', 20);
            $table->unsignedInteger('active_accounts');
            $table->primary(['day', 'role']);
        });
        Schema::create('job_view_totals', function (Blueprint $table): void {
            $table->foreignId('job_listing_id')->constrained()->cascadeOnDelete();
            $table->date('day');
            $table->unsignedInteger('views');
            $table->primary(['job_listing_id', 'day']);
            $table->index('day');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('job_view_totals');
        Schema::dropIfExists('activity_totals');
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('last_active_on'));
    }
};
