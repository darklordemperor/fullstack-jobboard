<?php

namespace App\Application\JobListings\DTOs;

final readonly class KeywordSuggestion
{
    /**
     * @param  string  $words  What to search for, with a space between the words
     * @param  string|null  $spelling  What to tell the visitor, when the spelling changed
     */
    public function __construct(public string $words, public ?string $spelling) {}
}
