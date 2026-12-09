<?php

namespace App\Support;

use App\Domain\JobListings\Entities\SavedJobSearch;

final class SavedJobSearchUrl
{
    public static function for(SavedJobSearch $search): string
    {
        $filters = $search->filters();
        $types = $filters['employmentTypes'];
        unset($filters['employmentTypes']);
        $query = http_build_query(['savedSearch' => $search->id] + $filters, '', '&', PHP_QUERY_RFC3986);
        foreach ($types as $type) {
            $query .= '&employmentType='.rawurlencode($type);
        }

        return '/jobseeker/browse?'.$query;
    }
}
