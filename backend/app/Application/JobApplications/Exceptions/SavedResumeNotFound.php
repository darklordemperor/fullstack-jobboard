<?php

namespace App\Application\JobApplications\Exceptions;

use DomainException;

final class SavedResumeNotFound extends DomainException
{
    public function __construct()
    {
        parent::__construct('This saved resume is unavailable. Choose another resume or upload a PDF.');
    }
}
