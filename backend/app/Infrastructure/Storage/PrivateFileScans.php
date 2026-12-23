<?php

namespace App\Infrastructure\Storage;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

final class PrivateFileScans
{
    public function enqueue(string $path, string $contents): void
    {
        if (! preg_match('/^%PDF-[12]\.[0-9](?:\r|\n)/D', $contents) || ! str_ends_with(rtrim($contents), '%%EOF')) {
            throw ValidationException::withMessages(['file' => 'Upload a valid PDF document.']);
        }
        DB::table('private_file_scans')->insert([
            'path' => $path, 'status' => 'pending', 'sha256' => hash('sha256', $contents), 'retry_at' => now(),
            'scan_id' => (string) Str::uuid(), 'enqueued_at' => now(),
        ]);
    }

    public function status(string $path): ?string
    {
        return DB::table('private_file_scans')->where('path', $path)->value('status');
    }

    public function verdict(string $path): ?object
    {
        return DB::table('private_file_scans')->where('path', $path)->first(['status', 'sha256']);
    }

    public function statuses(array $paths): array
    {
        return DB::table('private_file_scans')->whereIn('path', $paths)->pluck('status', 'path')->all();
    }

    public function remove(string $path): void
    {
        DB::table('private_file_scans')->where('path', $path)->delete();
    }

    public function scanPending(ClamAvScanner $scanner, int &$failed = 0): int
    {
        $updated = 0;
        $rows = DB::table('private_file_scans')->whereIn('status', ['pending', 'unavailable'])
            ->where('retry_at', '<=', now())->orderBy('retry_at')->limit(20)->get();
        foreach ($rows as $row) {
            $contents = Storage::disk('local')->get($row->path);
            $intact = $contents !== null && hash_equals($row->sha256, hash('sha256', $contents));
            $status = $intact ? $scanner->scan($contents) : 'rejected';
            $updated += DB::table('private_file_scans')->where('path', $row->path)->where('sha256', $row->sha256)
                ->whereIn('status', ['pending', 'unavailable'])->update([
                    'status' => $status, 'retry_at' => now()->addMinutes(5),
                    'scanned_at' => $intact && $status !== 'unavailable' ? now() : null,
                ]);
            if ($status === 'unavailable') {
                $failed++;
                break;
            }
        }

        return $updated;
    }

    public function operations(): array
    {
        $scans = DB::table('private_file_scans');
        $waiting = (clone $scans)->whereIn('status', ['pending', 'unavailable']);
        $oldest = (clone $waiting)->min('enqueued_at');
        $last = (clone $scans)->max('scanned_at');

        return [
            'waiting' => $waiting->count(),
            'oldestWaitingMinutes' => $oldest === null ? null : max(0, (int) CarbonImmutable::parse($oldest, 'UTC')->diffInMinutes(now('UTC'))),
            'lastSuccessfulScanAt' => $last === null ? null : CarbonImmutable::parse($last, 'UTC')->toIso8601String(),
            'retryable' => $scans->where('status', 'unavailable')->orderBy('enqueued_at')->limit(20)->pluck('scan_id'),
        ];
    }

    public function retry(string $id): bool
    {
        return DB::table('private_file_scans')->where('scan_id', $id)->where('status', 'unavailable')
            ->update(['status' => 'pending', 'retry_at' => now()]) === 1;
    }
}
