<?php

namespace App\Http\Resources;

use App\Domain\JobListings\Entities\JobListing;
use Illuminate\Http\Request;

class EmployerJobListingResource extends JobListingResource
{
    /** @param array<string, mixed>|null $moderation */
    public function __construct(JobListing $resource, private readonly ?array $moderation = null)
    {
        parent::__construct($resource);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        /** @var JobListing $jobListing */
        $jobListing = $this->resource;

        return parent::toArray($request) + [
            'hiringTarget' => $jobListing->hiringTarget,
            'hiredCount' => $jobListing->hiredCount,
            'moderationHidden' => $jobListing->moderationHidden,
            'moderation' => $this->whenNotNull($this->moderation),
        ];
    }
}
