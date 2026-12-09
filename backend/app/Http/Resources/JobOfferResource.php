<?php

namespace App\Http\Resources;

use App\Domain\JobApplications\ValueObjects\JobOffer;
use DateTimeZone;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Psr\Clock\ClockInterface;

class JobOfferResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var JobOffer $offer */
        $offer = $this->resource;
        $utc = new DateTimeZone('UTC');
        $offer = $offer->at(app(ClockInterface::class)->now());

        return [
            'id' => $offer->id,
            'terms' => $offer->terms,
            'status' => $offer->status->value,
            'sentAt' => $offer->sentAt->setTimezone($utc)->format('Y-m-d\TH:i:s.u\Z'),
            'resolvedAt' => $offer->resolvedAt?->setTimezone($utc)->format('Y-m-d\TH:i:s.u\Z'),
            'expiresAt' => $offer->expiresAt?->setTimezone($utc)->format('Y-m-d\TH:i:s.u\Z'),
        ];
    }
}
