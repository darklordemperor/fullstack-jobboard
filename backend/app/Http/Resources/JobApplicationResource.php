<?php

namespace App\Http\Resources;

use App\Domain\JobApplications\Entities\JobApplication;
use App\Infrastructure\Storage\PrivateFileScans;
use DateTimeZone;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class JobApplicationResource extends JsonResource
{
    /**
     * @param  iterable<JobApplication>  $applications
     * @return list<array<string, mixed>> Without the resume sections, which only the page of one application shows.
     */
    public static function forList(iterable $applications, Request $request): array
    {
        return array_map(static function (array $item): array {
            unset($item['careerProfile']['resume']);

            return $item;
        }, self::collection($applications)->resolve($request));
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        /** @var JobApplication $application */
        $application = $this->resource;
        $offer = $application->offer;
        $utc = new DateTimeZone('UTC');
        $scan = $application->resume === null ? null : app(PrivateFileScans::class)->status($application->resume->path);

        return [
            'id' => $application->id,
            'jobListing' => [
                'id' => $application->jobListingId,
                'title' => $application->jobTitle,
            ],
            'applicant' => [
                'id' => $application->applicantId,
                'name' => $application->applicantName,
                'email' => $application->applicantEmail,
            ],
            'coverLetter' => $application->coverLetter,
            ...($application->careerProfile === null ? [] : ['careerProfile' => $application->careerProfile->toArray()]),
            ...($application->screeningResponses === [] ? [] : ['screeningResponses' => $application->screeningResponses]),
            'resume' => [
                'available' => $application->resume !== null && in_array($scan, [null, 'clean'], true),
                ...($application->resume === null ? [] : ['scanStatus' => $scan ?? 'legacy']),
                'originalName' => $application->resume?->originalName,
                'size' => $application->resume?->size,
            ],
            'status' => $application->status->value,
            ...($request->user()?->role === 'employer' ? ['assignedRecruiterId' => $application->assignedRecruiterId] : []),
            'offer' => $offer === null ? null : JobOfferResource::make($offer)->resolve($request),
            'hiringTargetReached' => $application->hiringTargetReached,
            'statusChangedAt' => $application->statusChangedAt->setTimezone($utc)->format('Y-m-d\TH:i:s.u\Z'),
            'withdrawnAt' => $application->withdrawnAt?->setTimezone($utc)->format('Y-m-d\TH:i:s.u\Z'),
            'appliedAt' => $application->createdAt->setTimezone($utc)->format('Y-m-d\TH:i:s.u\Z'),
            'updatedAt' => $application->updatedAt->setTimezone($utc)->format('Y-m-d\TH:i:s.u\Z'),
        ];
    }
}
