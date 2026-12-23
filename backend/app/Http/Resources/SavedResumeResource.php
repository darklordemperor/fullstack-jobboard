<?php

namespace App\Http\Resources;

use App\Domain\JobApplications\Entities\SavedResume;
use App\Infrastructure\Storage\PrivateFileScans;
use DateTimeZone;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

final class SavedResumeResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var SavedResume $resume */
        $resume = $this->resource;

        return [
            'id' => $resume->id,
            'originalName' => $resume->attachment->originalName,
            'size' => $resume->attachment->size,
            'scanStatus' => app(PrivateFileScans::class)->status($resume->attachment->path) ?? 'legacy',
            'createdAt' => $resume->createdAt->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\TH:i:s.u\Z'),
        ];
    }
}
