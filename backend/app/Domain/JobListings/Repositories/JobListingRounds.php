<?php

namespace App\Domain\JobListings\Repositories;

interface JobListingRounds
{
    public function history(int $employer, int $listing): array;

    public function successor(int $listing): ?int;

    public function link(int $previous, int $next): void;
}
