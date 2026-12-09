<?php

namespace App\Application\JobApplications\Exceptions;

use DomainException;

final class JobApplicationDraftConflict extends DomainException
{
    public function __construct()
    {
        parent::__construct('This draft changed in another tab. Load the latest draft to continue.');
    }
}
