<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->boolean('email_application_updates')->default(true);
            $table->boolean('email_application_messages')->default(false);
            $table->boolean('in_app_application_updates')->default(true);
            $table->boolean('in_app_application_messages')->default(true);
            $table->boolean('in_app_interviews')->default(true);
            $table->boolean('in_app_offers')->default(true);
            $table->string('notification_timezone', 64)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn([
                'email_application_updates', 'email_application_messages', 'in_app_application_updates',
                'in_app_application_messages', 'in_app_interviews', 'in_app_offers', 'notification_timezone',
            ]);
        });
    }
};
