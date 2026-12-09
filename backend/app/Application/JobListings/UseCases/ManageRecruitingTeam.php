<?php

namespace App\Application\JobListings\UseCases;

use App\Domain\JobListings\Repositories\RecruitingTeamRepository;
use App\Domain\JobListings\Services\RecruitingInvitationMailer;
use App\Domain\JobListings\ValueObjects\RecruitingPermissions;
use DateInterval;
use DomainException;
use Psr\Clock\ClockInterface;

final readonly class ManageRecruitingTeam
{
    public function __construct(
        private RecruitingTeamRepository $teams,
        private RecruitingInvitationMailer $mailer,
        private ClockInterface $clock,
    ) {}

    public function dashboard(int $actorId, string $email): array
    {
        return $this->teams->dashboard($actorId, strtolower($email), $this->clock->now());
    }

    public function invite(int $actorId, string $actorName, string $actorEmail, string $email, RecruitingPermissions $permissions): void
    {
        $email = strtolower(trim($email));
        if (strcasecmp($actorEmail, $email) === 0) {
            throw new DomainException('You already own this workspace.');
        }
        $this->ensurePermissionSelected($permissions);

        $this->teams->transaction(function () use ($actorId, $actorName, $email, $permissions): void {
            $now = $this->clock->now();
            $expiresAt = $now->add(new DateInterval('P7D'));
            $token = bin2hex(random_bytes(32));
            $id = $this->teams->invite($actorId, $email, $permissions, hash('sha256', $token), $expiresAt, $now);
            $this->teams->record($actorId, $actorId, $actorName, 'team.invited', $id, $now);
            $this->mailer->send($id, $email, $actorName, $token, $expiresAt);
        });
    }

    public function resend(int $actorId, string $actorName, int $membershipId): void
    {
        $this->teams->transaction(function () use ($actorId, $actorName, $membershipId): void {
            $now = $this->clock->now();
            $expiresAt = $now->add(new DateInterval('P7D'));
            $token = bin2hex(random_bytes(32));
            $email = $this->teams->resend($actorId, $membershipId, hash('sha256', $token), $expiresAt, $now);
            $this->teams->record($actorId, $actorId, $actorName, 'team.invitationResent', $membershipId, $now);
            $this->mailer->send($membershipId, $email, $actorName, $token, $expiresAt);
        });
    }

    public function accept(int|string $invitation, int $actorId, string $actorName, string $email): void
    {
        $this->teams->transaction(function () use ($invitation, $actorId, $actorName, $email): void {
            $now = $this->clock->now();
            $accepted = $this->teams->accept($invitation, $actorId, strtolower($email), $now);
            $this->teams->record($accepted['ownerId'], $actorId, $actorName, 'team.accepted', $accepted['membershipId'], $now);
        });
    }

    public function changePermissions(int $actorId, string $actorName, int $membershipId, RecruitingPermissions $permissions): void
    {
        $this->ensurePermissionSelected($permissions);
        $this->teams->transaction(function () use ($actorId, $actorName, $membershipId, $permissions): void {
            $now = $this->clock->now();
            $this->teams->update($actorId, $membershipId, $permissions, $now);
            $this->teams->record($actorId, $actorId, $actorName, 'team.permissionsChanged', $membershipId, $now);
        });
    }

    public function revoke(int $actorId, string $actorName, int $membershipId): void
    {
        $this->teams->transaction(function () use ($actorId, $actorName, $membershipId): void {
            $now = $this->clock->now();
            $this->teams->revoke($actorId, $membershipId, $now);
            $this->teams->record($actorId, $actorId, $actorName, 'team.revoked', $membershipId, $now);
        });
    }

    private function ensurePermissionSelected(RecruitingPermissions $permissions): void
    {
        if (! $permissions->allows('view')) {
            throw new DomainException('Select at least one workspace permission.');
        }
    }
}
