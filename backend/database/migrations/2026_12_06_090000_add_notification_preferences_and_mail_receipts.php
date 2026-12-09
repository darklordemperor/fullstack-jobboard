<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->boolean('email_interviews')->default(false);
            $table->boolean('email_offers')->default(false);
        });

        Schema::create('notification_mail_receipts', function (Blueprint $table): void {
            $table->uuid('notification_id')->primary();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamp('sent_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notification_mail_receipts');
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn(['email_interviews', 'email_offers']);
        });
    }
};
