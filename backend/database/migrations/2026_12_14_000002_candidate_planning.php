<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('job_offers', function (Blueprint $t) {
            $t->dateTime('requested_until', 6)->nullable();
            $t->string('extension_status', 12)->nullable();
        });
        Schema::create('application_goals', function (Blueprint $t) {
            $t->foreignId('user_id')->primary()->constrained()->cascadeOnDelete();
            $t->unsignedSmallInteger('target');
            $t->boolean('notify');
            $t->date('last_week')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('application_goals');
        Schema::table('job_offers', fn (Blueprint $t) => $t->dropColumn(['requested_until', 'extension_status']));
    }
};
