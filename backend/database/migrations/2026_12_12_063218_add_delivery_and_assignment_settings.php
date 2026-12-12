<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('email_deadlines')->default(false);
            $table->boolean('in_app_deadlines')->default(true);
        });
        Schema::table('saved_job_searches', function (Blueprint $table) {
            $table->json('delivery')->nullable();
            $table->json('delivery_history')->nullable();
        });
        Schema::table('job_listings', function (Blueprint $table) {
            $table->string('work_mode', 16)->nullable();
            $table->index(['status', 'work_mode']);
        });
        DB::table('job_listings')->where('employment_type', 'remote')->update(['work_mode' => 'remote']);
        Schema::create('dismissed_recommendations', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('job_listing_id')->constrained()->cascadeOnDelete();
            $table->primary(['user_id', 'job_listing_id']);
        });
        Schema::create('assignment_rules', function (Blueprint $table) {
            $table->foreignId('employer_id')->primary()->constrained('users')->cascadeOnDelete();
            $table->boolean('enabled');
            $table->unsignedSmallInteger('hours');
            $table->boolean('automatic');
            $table->unsignedBigInteger('last_member')->nullable();
        });
        Schema::create('deadline_deliveries', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('event', 128);
            $table->timestamp('created_at');
            $table->primary(['user_id', 'event']);
        });
    }

    public function down(): void
    {
        Schema::table('saved_job_searches', fn (Blueprint $table) => $table->dropColumn(['delivery', 'delivery_history']));
        Schema::table('job_listings', function (Blueprint $table) {
            $table->dropIndex(['status', 'work_mode']);
            $table->dropColumn('work_mode');
        });
        Schema::dropIfExists('dismissed_recommendations');
        Schema::dropIfExists('assignment_rules');
        Schema::dropIfExists('deadline_deliveries');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['email_deadlines', 'in_app_deadlines']);
        });
    }
};
