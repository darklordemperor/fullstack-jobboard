<?php

namespace App\Application\JobApplications\Contracts;

use App\Domain\Auth\Enums\EmployerClosureReason;

interface EmployerAccountClosure
{
    /** @return array{openApplications: int, incompleteOnboarding: int, publishedListings: int, teamMembers: int, assignedElsewhere: int} */
    public function preview(int $employer): array;

    /** @return 'closed'|'pending'|'password' */
    public function close(int $employer, #[\SensitiveParameter] string $password, EmployerClosureReason $reason): string;
}
