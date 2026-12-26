<?php

namespace App\Application\JobListings\Contracts;

use App\Application\JobListings\DTOs\KeywordSuggestion;

interface KeywordSuggester
{
    /** Returns null when another way to write the keyword would find nothing either. */
    public function suggest(string $keyword): ?KeywordSuggestion;
}
