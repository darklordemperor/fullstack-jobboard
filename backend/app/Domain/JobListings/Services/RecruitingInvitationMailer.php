<?php

namespace App\Domain\JobListings\Services;

use DateTimeImmutable;

interface RecruitingInvitationMailer
{
    public function send(int $membershipId, string $email, string $ownerName, string $token, DateTimeImmutable $expiresAt): void;
}
