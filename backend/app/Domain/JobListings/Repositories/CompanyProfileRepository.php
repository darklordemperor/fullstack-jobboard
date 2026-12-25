<?php

namespace App\Domain\JobListings\Repositories;

use App\Domain\JobListings\Entities\CompanyProfile;
use App\Domain\JobListings\ValueObjects\CompanyLogo;

interface CompanyProfileRepository
{
    public function findOwned(int $employerId): ?CompanyProfile;

    public function findPublic(int $employerId): ?CompanyProfile;

    public function save(CompanyProfile $profile, ?CompanyLogo $logo, bool $removeLogo): CompanyProfile;

    public function readLogo(CompanyProfile $profile): ?CompanyLogo;
}
