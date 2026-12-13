<?php

namespace App\Application\JobApplications\UseCases;

use App\Application\JobListings\UseCases\GetEmployerJobListing;
use App\Domain\JobApplications\Repositories\JobHiringFunnelRepository;
use App\Domain\JobApplications\ValueObjects\JobHiringFunnel;
use App\Domain\JobListings\ValueObjects\JobListingDeadline;
use DateTimeImmutable;
use DateTimeZone;

final readonly class GetJobHiringFunnel
{
    public function __construct(private GetEmployerJobListing $listings, private JobHiringFunnelRepository $repository) {}

    /** @return array<string, mixed> */
    public function execute(int $listingId, int $employerId, ?string $from, ?string $to): array
    {
        $listing = $this->listings->execute($listingId, $employerId);

        return ['listing' => ['id' => $listing->id, 'title' => $listing->title]] + $this->report($from, $to, $listingId, $employerId);
    }

    /** @return array<string, mixed> */
    public function workspace(int $employerId, ?string $from, ?string $to): array
    {
        return $this->report($from, $to, null, $employerId);
    }

    /** @return array<string, mixed> */
    private function report(?string $from, ?string $to, ?int $listingId, int $employerId): array
    {
        $zone = new DateTimeZone(JobListingDeadline::TIME_ZONE);
        $start = $from === null ? null : new DateTimeImmutable($from, $zone);
        $until = $to === null ? null : (new DateTimeImmutable($to, $zone))->modify('+1 day');
        $funnel = $listingId === null
            ? $this->repository->forWorkspace($employerId, $start, $until)
            : $this->repository->forListing($listingId, $start, $until);

        return [
            'from' => $from,
            'to' => $to,
            'stages' => [
                'applications' => $funnel->applications,
                'reviewed' => $funnel->reviewed,
                'shortlisted' => $funnel->shortlisted,
                'interviews' => $funnel->interviews,
                'offers' => $funnel->offers,
                'hires' => $funnel->hires,
                'rejections' => $funnel->rejections,
                'withdrawals' => $funnel->withdrawals,
            ],
            'conversion' => [
                'applicationToShortlist' => JobHiringFunnel::rate($funnel->shortlisted, $funnel->applications),
                'shortlistToInterview' => JobHiringFunnel::rate($funnel->interviews, $funnel->shortlisted),
                'interviewToOffer' => JobHiringFunnel::rate($funnel->offeredAfterInterview, $funnel->interviews),
                'offerToHire' => JobHiringFunnel::rate($funnel->hiredAfterOffer, $funnel->offers),
            ],
            'averageDaysToHire' => $funnel->averageDaysToHire,
            'sources' => array_map(static fn (string $source, int $applications): array => [
                'source' => $source, 'applications' => $applications,
            ], array_keys($funnel->sources), $funnel->sources),
            'campaignFunnel' => $funnel->campaignFunnel,
        ];
    }
}
