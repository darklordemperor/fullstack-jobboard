<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('talent_invitations', fn (Blueprint $t) => $t->index(['invited_at', 'membership_id', 'listing_id', 'status'], 'invitation_page_idx'));
        Schema::table('job_applications', fn (Blueprint $t) => $t->index(['job_listing_id', 'applicant_id', 'created_at'], 'invitation_conversion_idx'));
        Schema::table('users', function (Blueprint $t) {
            $t->index('suspended_at', 'pool_suspended_idx');
            $t->index('closed_at', 'pool_closed_idx');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->dropIndex('pool_suspended_idx');
            $t->dropIndex('pool_closed_idx');
        });
        Schema::table('job_applications', fn (Blueprint $t) => $t->dropIndex('invitation_conversion_idx'));
        Schema::table('talent_invitations', fn (Blueprint $t) => $t->dropIndex('invitation_page_idx'));
    }
};
