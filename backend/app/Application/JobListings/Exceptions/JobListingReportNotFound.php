<?php

namespace App\Application\JobListings\Exceptions;

use RuntimeException;

final class JobListingReportNotFound extends RuntimeException
{
    public function __construct()
    {
        parent::__construct('Job listing report not found.');
    }
}
