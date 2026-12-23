<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('private_file_scans', function (Blueprint $table): void {
            $table->uuid('scan_id')->nullable()->unique();
            $table->timestamp('enqueued_at')->nullable();
            $table->timestamp('scanned_at')->nullable();
            $table->index(['status', 'enqueued_at']);
        });
        DB::table('private_file_scans')->select('path', 'retry_at')->chunkById(200, function ($rows): void {
            foreach ($rows as $row) {
                DB::table('private_file_scans')->where('path', $row->path)->update([
                    'scan_id' => (string) Str::uuid(), 'enqueued_at' => $row->retry_at,
                ]);
            }
        }, 'path');
    }

    public function down(): void
    {
        Schema::table('private_file_scans', function (Blueprint $table): void {
            $table->dropUnique(['scan_id']);
            $table->dropIndex(['status', 'enqueued_at']);
            $table->dropColumn(['scan_id', 'enqueued_at', 'scanned_at']);
        });
    }
};
