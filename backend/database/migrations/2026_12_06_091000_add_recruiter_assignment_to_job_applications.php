<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('job_applications', function (Blueprint $table): void {
            $table->foreignId('assigned_recruiter_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('assigned_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->index(['job_listing_id', 'assigned_recruiter_id', 'status'], 'applications_listing_assignee_status');
        });
    }

    public function down(): void
    {
        Schema::table('job_applications', function (Blueprint $table): void {
            $table->dropIndex('applications_listing_assignee_status');
            $table->dropConstrainedForeignId('assigned_recruiter_id');
            $table->dropConstrainedForeignId('assigned_by_id');
        });
    }
};
