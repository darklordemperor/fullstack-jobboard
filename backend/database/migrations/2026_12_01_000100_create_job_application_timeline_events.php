<?php

use Carbon\CarbonImmutable;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('job_application_timeline_events', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('job_application_id')->constrained()->cascadeOnDelete();
            $table->string('type', 48);
            $table->dateTime('occurred_at', 6);
            $table->dateTime('related_at', 6)->nullable();
            $table->index(['job_application_id', 'occurred_at', 'id'], 'application_timeline_order_idx');
        });

        DB::table('job_applications')->select('id', 'status', 'created_at', 'status_changed_at')->chunkById(250, function ($applications): void {
            $events = [];
            foreach ($applications as $row) {
                $events[] = $this->event($row->id, 'application_submitted', $row->created_at ?? $row->status_changed_at);
                if ($row->status !== 'submitted') {
                    $events[] = $this->event($row->id, 'application_'.$row->status, $row->status_changed_at);
                }
            }
            DB::table('job_application_timeline_events')->insert($events);
        });

        DB::table('interviews')->chunkById(250, function ($interviews): void {
            $events = [];
            foreach ($interviews as $row) {
                $events[] = $this->event($row->job_application_id, 'interview_scheduled', $row->created_at ?? $row->scheduled_at);
                foreach (['confirmed', 'cancelled', 'completed', 'declined', 'no_show'] as $status) {
                    $at = $row->{$status.'_at'};
                    if ($at !== null) {
                        $events[] = $this->event($row->job_application_id, 'interview_'.$status, $at);
                    }
                }
                if ($row->reschedule_proposal !== null) {
                    $proposal = json_decode($row->reschedule_proposal, true, flags: JSON_THROW_ON_ERROR);
                    $events[] = $this->event($row->job_application_id, 'interview_reschedule_requested', $proposal['requested_at'], $proposal['scheduled_at']);
                    if ($proposal['resolved_at'] !== null) {
                        $events[] = $this->event($row->job_application_id, 'interview_reschedule_'.$proposal['status'], $proposal['resolved_at']);
                    }
                }
            }
            DB::table('job_application_timeline_events')->insert($events);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('job_application_timeline_events');
    }

    /** @return array{job_application_id: int, type: string, occurred_at: string, related_at: ?string} */
    private function event(int $applicationId, string $type, string $at, ?string $relatedAt = null): array
    {
        return [
            'job_application_id' => $applicationId,
            'type' => $type,
            'occurred_at' => CarbonImmutable::parse($at, 'UTC')->utc()->format('Y-m-d H:i:s.u'),
            'related_at' => $relatedAt === null ? null : CarbonImmutable::parse($relatedAt, 'UTC')->utc()->format('Y-m-d H:i:s.u'),
        ];
    }
};
