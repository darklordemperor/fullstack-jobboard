<?php

namespace App\Infrastructure\Mail;

use App\Domain\JobListings\Services\RecruitingInvitationMailer;
use App\Models\User;
use App\Notifications\RecruitingTeamInvitation;
use DateTimeImmutable;
use Illuminate\Support\Facades\Notification;

final class LaravelRecruitingInvitationMailer implements RecruitingInvitationMailer
{
    public function send(int $membershipId, string $email, string $ownerName, string $token, DateTimeImmutable $expiresAt): void
    {
        $locale = User::query()->where('email', $email)->first(['locale'])?->preferredLocale() ?? 'en';
        Notification::route('mail', $email)->notify(
            (new RecruitingTeamInvitation($membershipId, $ownerName, $token, $expiresAt))->locale($locale)->afterCommit(),
        );
    }
}
