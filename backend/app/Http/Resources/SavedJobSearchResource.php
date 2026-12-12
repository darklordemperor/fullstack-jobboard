<?php

namespace App\Http\Resources;

use App\Domain\JobListings\Entities\SavedJobSearch;
use App\Support\SavedJobSearchUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

final class SavedJobSearchResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var SavedJobSearch $search */
        $search = $this->resource;

        return [
            'id' => $search->id,
            'name' => $search->name,
            'filters' => $search->filters(),
            'delivery' => $search->delivery,
            'lastDigestOn' => $search->lastDigestOn,
            'history' => $search->history,
            'digestEnabled' => $search->digestEnabledAt !== null,
            'url' => SavedJobSearchUrl::for($search),
        ];
    }
}
