<?php

namespace App\Application\JobListings\UseCases;

use App\Application\JobListings\Contracts\KeywordSuggester;
use App\Application\JobListings\DTOs\SearchJobListingsData;
use App\Application\JobListings\DTOs\SearchJobListingsResult;
use App\Domain\JobListings\Repositories\JobListingRepository;
use App\Domain\JobListings\ValueObjects\JobListingSearchCriteria;

final readonly class SearchJobListings
{
    public function __construct(private JobListingRepository $jobListings, private KeywordSuggester $suggester) {}

    public function execute(SearchJobListingsData $data): SearchJobListingsResult
    {
        $criteria = new JobListingSearchCriteria(
            keyword: $data->keyword,
            location: $data->location,
            employmentTypes: $data->employmentTypes,
            salaryCap: $data->salaryCap,
            salaryFloor: $data->salaryFloor,
            category: $data->category,
            sort: $data->sort,
            page: $data->page,
            perPage: $data->perPage,
            savedByUserId: $data->savedByUserId,
            postedWithinDays: $data->postedWithinDays,
            closingWithinDays: $data->closingWithinDays,
            workMode: $data->workMode,
        );

        $page = $this->jobListings->searchPublished($criteria);
        $spelling = null;
        // Only a search without results pays for a second look.
        if ($page->total === 0 && $criteria->keyword !== null && $criteria->keyword !== '') {
            $suggestion = $this->suggester->suggest($criteria->keyword);
            $second = $suggestion === null ? $page : $this->jobListings->searchPublished($criteria->withWords($suggestion->words));
            if ($second->total > 0) {
                $page = $second;
                $spelling = $suggestion?->spelling;
            }
        }

        return new SearchJobListingsResult(
            page: $page,
            facets: $this->jobListings->facets(),
            correctedKeyword: $spelling,
        );
    }
}
