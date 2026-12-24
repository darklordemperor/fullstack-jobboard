<?php

namespace App\Domain\JobListings\Repositories;

use App\Domain\JobListings\ValueObjects\RecruitingPermissions;
use Closure;
use DateTimeImmutable;

interface RecruitingTeamRepository
{
    /** @template T
     * @param  Closure(): T  $action
     * @return T
     */
    public function transaction(Closure $action): mixed;

    /** @return array<string, mixed> */
    public function dashboard(int $actorId, string $email, DateTimeImmutable $at): array;

    public function permissions(int $ownerId, int $actorId, bool $lock, bool $requireVerifiedOwner = false): ?RecruitingPermissions;

    /** @return list<array{id: int, name: string}> */
    public function applicationAssignees(int $ownerId, ?int $memberId = null, bool $lock = false): array;

    public function invite(int $ownerId, string $email, RecruitingPermissions $permissions, string $tokenHash, DateTimeImmutable $expiresAt, DateTimeImmutable $at): int;

    public function resend(int $ownerId, int $membershipId, string $tokenHash, DateTimeImmutable $expiresAt, DateTimeImmutable $at): string;

    /** @return array{ownerId: int, membershipId: int} */
    public function accept(int|string $invitation, int $actorId, string $email, DateTimeImmutable $at): array;

    public function update(int $ownerId, int $membershipId, RecruitingPermissions $permissions, DateTimeImmutable $at): void;

    public function revoke(int $ownerId, int $membershipId, DateTimeImmutable $at): void;

    public function record(int $ownerId, int $actorId, string $actorName, string $action, ?int $subjectId, DateTimeImmutable $at): void;

    /** @param  array<int, string>  $actions  action by subject ID */
    public function recordMany(int $ownerId, int $actorId, string $actorName, array $actions, DateTimeImmutable $at): void;
}
