<?php

namespace App\Domain\JobListings\ValueObjects;

final readonly class ScreeningSubmission
{
    /** @param  list<?string>  $answers */
    public function __construct(public string $version, public array $answers) {}
}
