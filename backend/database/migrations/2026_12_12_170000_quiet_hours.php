<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->string('quiet_start', 5)->nullable();
            $t->string('quiet_end', 5)->nullable();
            $t->boolean('urgent_override')->default(true);
        });
        Schema::create('notification_deferrals', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('notice');
            $t->string('channel', 12);
            $t->string('delivery_key', 64)->unique();
            $t->timestamp('resume_at');
            $t->timestamp('processed_at')->nullable();
            $t->index(['user_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notification_deferrals');
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn(['quiet_start', 'quiet_end', 'urgent_override']));
    }
};
