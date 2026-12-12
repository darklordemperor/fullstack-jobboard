<?php

namespace App\Infrastructure\Queue;

use App\Infrastructure\Persistence\Eloquent\JobRecommendations;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

final class RefreshRecommendations implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $uniqueFor = 300;

    public function __construct(private readonly int $user) {}

    public function uniqueId(): string
    {
        return (string) $this->user;
    }

    public function handle(JobRecommendations $jobs): void
    {
        $jobs->forCandidate($this->user, true);
    }
}
