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
        Schema::create('job_offers', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('job_application_id')->constrained()->cascadeOnDelete();
            $table->string('offer_key', 32)->unique();
            $table->text('terms');
            $table->string('status', 16);
            $table->dateTime('sent_at', 6);
            $table->dateTime('resolved_at', 6)->nullable();
            $table->dateTime('expires_at', 6)->nullable();
            $table->index(['job_application_id', 'id']);
        });

        DB::table('job_applications')->select('id', 'job_offer')->whereNotNull('job_offer')->chunkById(250, function ($applications): void {
            $offers = $applications->map(function ($application): array {
                $offer = json_decode($application->job_offer, true, flags: JSON_THROW_ON_ERROR);

                return [
                    'job_application_id' => $application->id,
                    'offer_key' => $offer['id'],
                    'terms' => $offer['terms'],
                    'status' => $offer['status'],
                    'sent_at' => $this->toDatabaseDate($offer['sent_at']),
                    'resolved_at' => $this->toDatabaseDate($offer['resolved_at']),
                ];
            });

            DB::table('job_offers')->insert($offers->all());
        });
    }

    public function down(): void
    {
        $latestIds = DB::table('job_offers')->selectRaw('MAX(id)')->groupBy('job_application_id');
        DB::table('job_offers')->whereIn('id', $latestIds)->chunkById(250, function ($offers): void {
            foreach ($offers as $offer) {
                $status = in_array($offer->status, ['revoked', 'expired'], true) ? 'cancelled' : $offer->status;
                if ($status === 'pending' && $offer->expires_at !== null && CarbonImmutable::parse($offer->expires_at, 'UTC')->isPast()) {
                    $status = 'cancelled';
                }
                DB::table('job_applications')->where('id', $offer->job_application_id)->update([
                    'job_offer' => json_encode([
                        'id' => $offer->offer_key,
                        'terms' => $offer->terms,
                        'status' => $status,
                        'sent_at' => CarbonImmutable::parse($offer->sent_at, 'UTC')->toIso8601String(),
                        'resolved_at' => $offer->resolved_at !== null
                            ? CarbonImmutable::parse($offer->resolved_at, 'UTC')->toIso8601String()
                            : ($status === 'cancelled' && $offer->expires_at !== null ? CarbonImmutable::parse($offer->expires_at, 'UTC')->toIso8601String() : null),
                    ], JSON_THROW_ON_ERROR),
                ]);
            }
        });

        Schema::dropIfExists('job_offers');
    }

    private function toDatabaseDate(?string $date): ?string
    {
        return $date === null ? null : CarbonImmutable::parse($date)->utc()->format('Y-m-d H:i:s.u');
    }
};
