<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobListings\Repositories\RecruitingTeamRepository;
use App\Domain\JobListings\ValueObjects\RecruitingPermissions;
use Closure;
use DateTimeImmutable;
use DateTimeZone;
use DomainException;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use stdClass;

final class EloquentRecruitingTeamRepository implements RecruitingTeamRepository
{
    public function transaction(Closure $action): mixed
    {
        return DB::transaction($action, attempts: 3);
    }

    public function dashboard(int $actorId, string $email, DateTimeImmutable $at): array
    {
        return [
            'members' => DB::table('recruiting_team_members')->where('owner_id', $actorId)->orderByDesc('id')->get()
                ->map(fn (stdClass $row): array => [
                    'id' => (int) $row->id,
                    'email' => $row->invited_email,
                    'status' => $row->status,
                    'invitationExpiresAt' => $row->invitation_expires_at === null ? null : $this->isoDate($row->invitation_expires_at),
                    'invitationExpired' => $row->status === 'pending' && ($row->invitation_expires_at === null
                        || new DateTimeImmutable($row->invitation_expires_at, new DateTimeZone('UTC')) <= $at),
                    'manageListings' => (bool) $row->manage_listings,
                    'manageApplications' => (bool) $row->manage_applications,
                ])->all(),
            'invitations' => $this->sharedWorkspaces()->where('members.invited_email', $email)->where('members.status', 'pending')
                ->where('members.invitation_expires_at', '>', $at)
                ->orderByDesc('members.id')->get()->map(fn (stdClass $row): array => $this->workspace($row) + [
                    'invitationExpiresAt' => $this->isoDate($row->invitation_expires_at),
                ])->all(),
            'workspaces' => $this->sharedWorkspaces()->where('members.member_id', $actorId)->where('members.status', 'active')
                ->orderBy('owner_name')->get()->map($this->workspace(...))->all(),
            'activity' => DB::table('recruiting_team_activity')->where('owner_id', $actorId)->orderByDesc('id')->limit(50)->get()
                ->map(fn (stdClass $row): array => [
                    'id' => (int) $row->id,
                    'actorName' => $row->actor_name,
                    'action' => $row->action,
                    'subjectId' => $row->subject_id === null ? null : (int) $row->subject_id,
                    'createdAt' => $this->isoDate($row->created_at),
                ])->all(),
        ];
    }

    public function permissions(int $ownerId, int $actorId, bool $lock, bool $requireVerifiedOwner = false): ?RecruitingPermissions
    {
        $query = $this->sharedWorkspaces()->where('members.owner_id', $ownerId)->where('members.member_id', $actorId)
            ->where('members.status', 'active');
        if ($requireVerifiedOwner) {
            $query->whereNotNull('owners.email_verified_at');
        }
        // Lock the membership only. Owner rows are locked after applications.
        $row = ($lock ? $query->lock('for update of members') : $query)->first();

        return $row === null ? null : new RecruitingPermissions((bool) $row->manage_listings, (bool) $row->manage_applications);
    }

    public function invite(int $ownerId, string $email, RecruitingPermissions $permissions, string $tokenHash, DateTimeImmutable $expiresAt, DateTimeImmutable $at): int
    {
        DB::table('users')->lockForUpdate()->find($ownerId, ['id']);
        $members = DB::table('recruiting_team_members')->where('owner_id', $ownerId)->where('invited_email', $email);
        $existing = $members->first();
        if ($existing !== null && $existing->status !== 'revoked') {
            throw new DomainException('This email already has a team membership or invitation.');
        }

        $fields = $this->permissionValues($permissions, $at) + [
            'status' => 'pending',
            'member_id' => null,
            'invitation_token_hash' => $tokenHash,
            'invitation_expires_at' => $expiresAt,
        ];
        if ($existing !== null) {
            $members->update($fields);

            return (int) $existing->id;
        }

        return (int) DB::table('recruiting_team_members')->insertGetId($fields + [
            'owner_id' => $ownerId,
            'invited_email' => $email,
            'created_at' => $at,
        ]);
    }

    public function applicationAssignees(int $ownerId, ?int $memberId = null, bool $lock = false): array
    {
        $query = DB::table('users')->where('role', UserRole::Employer->value)->whereNull('suspended_at')
            ->when($memberId !== null, fn (Builder $query) => $query->where('id', $memberId))
            ->where(function (Builder $query) use ($ownerId): void {
                $query->where('id', $ownerId)->orWhereIn('id', DB::table('recruiting_team_members')
                    ->select('member_id')->where('owner_id', $ownerId)->where('status', 'active')->where('manage_applications', true));
            });

        if ($lock && $memberId !== $ownerId) {
            $membership = DB::table('recruiting_team_members')->where('owner_id', $ownerId)
                ->where('member_id', $memberId)->where('status', 'active')->where('manage_applications', true)
                ->lockForUpdate()->first(['id']);
            if ($membership === null) {
                return [];
            }
        }

        return ($lock ? $query->lockForUpdate() : $query)->orderBy('name')->orderBy('id')->get(['id', 'name'])
            ->map(fn (stdClass $row): array => ['id' => (int) $row->id, 'name' => $row->name])->all();
    }

    public function resend(int $ownerId, int $membershipId, string $tokenHash, DateTimeImmutable $expiresAt, DateTimeImmutable $at): string
    {
        $query = DB::table('recruiting_team_members')->where('owner_id', $ownerId)
            ->where('id', $membershipId)->where('status', 'pending');
        $membership = $query->lockForUpdate()->first(['invited_email']);
        if ($membership === null) {
            throw new DomainException('This team invitation is unavailable.');
        }

        $query->update([
            'invitation_token_hash' => $tokenHash,
            'invitation_expires_at' => $expiresAt,
            'updated_at' => $at,
        ]);

        return $membership->invited_email;
    }

    public function accept(int|string $invitation, int $actorId, string $email, DateTimeImmutable $at): array
    {
        $query = $this->sharedWorkspaces()->where('members.invited_email', $email)->where('members.status', 'pending')
            ->where('members.invitation_expires_at', '>', $at);
        if (is_int($invitation)) {
            $query->where('members.id', $invitation);
        } else {
            $query->where('members.invitation_token_hash', hash('sha256', $invitation));
        }
        $membership = $query->lockForUpdate()->first();
        if ($membership === null || (int) $membership->owner_id === $actorId) {
            throw new DomainException('This invitation is unavailable for your account.');
        }

        if ($this->permissions((int) $membership->owner_id, $actorId, true) !== null) {
            throw new DomainException('You already belong to this workspace.');
        }

        DB::table('recruiting_team_members')->where('id', $membership->id)->update([
            'member_id' => $actorId,
            'status' => 'active',
            'invitation_token_hash' => null,
            'invitation_expires_at' => null,
            'updated_at' => $at,
        ]);

        return ['ownerId' => (int) $membership->owner_id, 'membershipId' => (int) $membership->id];
    }

    public function update(int $ownerId, int $membershipId, RecruitingPermissions $permissions, DateTimeImmutable $at): void
    {
        $this->manageableMembership($ownerId, $membershipId)->update($this->permissionValues($permissions, $at));
    }

    public function revoke(int $ownerId, int $membershipId, DateTimeImmutable $at): void
    {
        $this->manageableMembership($ownerId, $membershipId)->update([
            'member_id' => null, 'status' => 'revoked',
            'invitation_token_hash' => null, 'invitation_expires_at' => null, 'updated_at' => $at,
        ]);
    }

    public function record(int $ownerId, int $actorId, string $actorName, string $action, ?int $subjectId, DateTimeImmutable $at): void
    {
        DB::table('recruiting_team_activity')->insert([
            'owner_id' => $ownerId, 'actor_id' => $actorId, 'actor_name' => $actorName,
            'action' => $action, 'subject_id' => $subjectId, 'created_at' => $at,
        ]);
    }

    public function recordMany(int $ownerId, int $actorId, string $actorName, array $actions, DateTimeImmutable $at): void
    {
        foreach (array_chunk($actions, 500, true) as $chunk) {
            DB::table('recruiting_team_activity')->insert(array_map(fn (int $subjectId, string $action): array => [
                'owner_id' => $ownerId, 'actor_id' => $actorId, 'actor_name' => $actorName,
                'action' => $action, 'subject_id' => $subjectId, 'created_at' => $at,
            ], array_keys($chunk), $chunk));
        }
    }

    private function sharedWorkspaces(): Builder
    {
        return DB::table('recruiting_team_members as members')->join('users as owners', 'owners.id', '=', 'members.owner_id')
            ->where('owners.role', UserRole::Employer->value)->whereNull('owners.suspended_at')
            ->select('members.id', 'members.owner_id', 'members.manage_listings', 'members.manage_applications', 'members.invitation_expires_at', 'owners.name as owner_name');
    }

    private function manageableMembership(int $ownerId, int $membershipId): Builder
    {
        $query = DB::table('recruiting_team_members')->where('owner_id', $ownerId)->where('id', $membershipId)->where('status', '!=', 'revoked');
        if ($query->lockForUpdate()->first(['id']) === null) {
            throw new DomainException('This team membership is unavailable.');
        }

        return $query;
    }

    private function permissionValues(RecruitingPermissions $permissions, DateTimeImmutable $at): array
    {
        return ['manage_listings' => $permissions->manageListings, 'manage_applications' => $permissions->manageApplications, 'updated_at' => $at];
    }

    private function workspace(stdClass $row): array
    {
        return ['id' => (int) $row->id, 'ownerId' => (int) $row->owner_id, 'ownerName' => $row->owner_name,
            'manageListings' => (bool) $row->manage_listings, 'manageApplications' => (bool) $row->manage_applications];
    }

    private function isoDate(string $value): string
    {
        return (new DateTimeImmutable($value, new DateTimeZone('UTC')))->format(DATE_ATOM);
    }
}
