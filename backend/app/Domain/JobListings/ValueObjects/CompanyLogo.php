<?php

namespace App\Domain\JobListings\ValueObjects;

final readonly class CompanyLogo
{
    public function __construct(public string $contents, public string $mimeType) {}
}
