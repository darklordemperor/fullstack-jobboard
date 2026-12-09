<?php

namespace App\Http\Resources;

use App\Domain\JobApplications\Entities\JobApplicationDraft;
use DateTimeZone;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

final class JobApplicationDraftResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var JobApplicationDraft $draft */
        $draft = $this->resource;

        return [
            'coverLetter' => $draft->coverLetter,
            ...($draft->careerProfile === null ? [] : ['careerProfile' => $draft->careerProfile->toArray()]),
            ...($draft->screening === null ? [] : [
                'screeningVersion' => $draft->screening->version,
                'screeningAnswers' => $draft->screening->answers,
            ]),
            'revision' => $draft->revision,
            'resume' => $draft->resume === null ? null : [
                'originalName' => $draft->resume->originalName,
                'size' => $draft->resume->size,
            ],
            'updatedAt' => $draft->updatedAt->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\TH:i:s.u\Z'),
        ];
    }
}
