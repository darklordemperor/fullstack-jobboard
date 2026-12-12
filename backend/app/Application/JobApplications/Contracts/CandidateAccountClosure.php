<?php

namespace App\Application\JobApplications\Contracts;

interface CandidateAccountClosure
{
    /** @return array{openApplications: int, incompleteOnboarding: int, resumeCopies: int} */
    public function preview(int $candidate): array;

    /** @return 'closed'|'pending'|'password' */
    public function close(int $candidate, #[\SensitiveParameter] string $password): string;

    public function purgeResumes(ResumeStorage $storage, ?int $only = null): int;

    /** @return iterable<int> */
    public function pendingResumePurgeIds(): iterable;
}
