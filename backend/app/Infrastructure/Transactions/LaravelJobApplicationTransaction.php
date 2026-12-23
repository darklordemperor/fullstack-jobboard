<?php

namespace App\Infrastructure\Transactions;

use App\Application\JobApplications\Contracts\JobApplicationTransaction;
use Closure;
use Illuminate\Support\Facades\DB;

final class LaravelJobApplicationTransaction implements JobApplicationTransaction
{
    public function run(int $applicationId, Closure $operation, bool $lockListing = false): mixed
    {
        return DB::transaction(function () use ($applicationId, $operation, $lockListing): mixed {
            $application = DB::table('job_applications')->lockForUpdate()->find($applicationId, ['id', 'job_listing_id']);
            if ($lockListing && $application !== null) {
                DB::table('job_listings')->lockForUpdate()->find($application->job_listing_id, ['id']);
            }

            return $operation();
        }, attempts: 3);
    }
}
