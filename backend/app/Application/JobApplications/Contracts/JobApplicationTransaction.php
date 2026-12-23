<?php

namespace App\Application\JobApplications\Contracts;

use Closure;

interface JobApplicationTransaction
{
    /**
     * @template TResult
     *
     * @param  Closure(): TResult  $operation
     * @return TResult
     */
    public function run(int $applicationId, Closure $operation, bool $lockListing = false): mixed;
}
