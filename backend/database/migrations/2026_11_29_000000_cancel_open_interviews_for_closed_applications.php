<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $changedAt = now();

        DB::table('interviews')
            ->whereIn('status', ['scheduled', 'confirmed'])
            ->whereIn('job_application_id', DB::table('job_applications')
                ->select('id')
                ->whereIn('status', ['withdrawn', 'rejected']))
            ->update([
                'status' => 'cancelled',
                'cancelled_at' => $changedAt,
                'updated_at' => $changedAt,
            ]);
    }

    public function down(): void
    {
        // Cancellation history cannot be distinguished from cancellations made after this repair.
    }
};
