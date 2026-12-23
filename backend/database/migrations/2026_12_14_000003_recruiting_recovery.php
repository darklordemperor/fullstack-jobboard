<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('reassignment_plans', fn (Blueprint $t) => $t->json('conflicts')->nullable());
        Schema::create('talent_memberships', function (Blueprint $t) {
            $t->id();
            $t->foreignId('candidate_id')->constrained('users')->cascadeOnDelete();
            $t->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
            $t->foreignId('application_id')->constrained('job_applications')->cascadeOnDelete();
            $t->timestamp('expires_at')->index();
            $t->text('notes')->nullable();
            $t->string('tags')->nullable();
            $t->unique(['owner_id', 'candidate_id']);
        });
        Schema::create('talent_invitations', function (Blueprint $t) {
            $t->foreignId('membership_id')->constrained('talent_memberships')->cascadeOnDelete();
            $t->foreignId('listing_id')->constrained('job_listings')->cascadeOnDelete();
            $t->primary(['membership_id', 'listing_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('talent_invitations');
        Schema::dropIfExists('talent_memberships');
        Schema::table('reassignment_plans', fn (Blueprint $t) => $t->dropColumn('conflicts'));
    }
};
