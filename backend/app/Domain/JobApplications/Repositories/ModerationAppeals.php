<?php

namespace App\Domain\JobApplications\Repositories;

interface ModerationAppeals
{
    public function page(?int $owner, int $page): array;

    public function submit(int $owner, int $decision, string $statement): bool;

    public function resolve(int $decision, int $actor, string $outcome, string $reason): bool;
}
