<?php

namespace App\Infrastructure\Queue;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Cache;

final class StagingQueueProbe implements ShouldQueue
{
    use Queueable;

    public function __construct(private readonly string $key) {}

    public function handle(): void
    {
        Cache::put($this->key, true, now()->addMinutes(5));
    }
}
