<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Application\JobApplications\Contracts\EmployerAccountClosure;
use App\Domain\Auth\Enums\EmployerClosureReason;
use App\Models\User;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * Applicants keep their own history: the jobs, their status and the messages they received.
 * Working material of the closed workspace goes, because nobody could open it again.
 */
final class EloquentEmployerAccountClosure implements EmployerAccountClosure
{
    private const array OPEN = ['submitted', 'reviewing', 'shortlisted'];

    public function __construct(private readonly EmployerClosureTotals $totals) {}

    public function preview(int $employer): array
    {
        return [
            'openApplications' => $this->applications($employer)->whereIn('status', self::OPEN)->count(),
            'incompleteOnboarding' => DB::table('onboarding_tasks')->whereNull('completed_at')
                ->whereIn('job_application_id', $this->applications($employer)->where('status', 'hired')->select('id'))->count(),
            'publishedListings' => $this->listings($employer)->where('status', 'published')->count(),
            'teamMembers' => DB::table('recruiting_team_members')->where('owner_id', $employer)->where('status', 'active')->count(),
            'assignedElsewhere' => $this->assignedElsewhere($employer)->count(),
        ];
    }

    public function close(int $employer, #[\SensitiveParameter] string $password, EmployerClosureReason $reason): string
    {
        $email = (string) DB::table('users')->where('id', $employer)->value('email');
        // Read the keys first so the transaction locks existing rows only and starts with a fresh snapshot.
        $locks = [
            'recruiting_team_members' => $this->memberships($employer, $email)->orderBy('id')->pluck('id'),
            'job_applications' => $this->applications($employer)->pluck('id')
                ->merge($this->assignedElsewhere($employer)->pluck('id'))->unique()->sort()->values(),
            'job_listings' => $this->listings($employer)->orderBy('id')->pluck('id'),
        ];

        return DB::transaction(function () use ($employer, $password, $reason, $locks): string {
            foreach ($locks as $table => $ids) {
                foreach ($ids->chunk(500) as $batch) {
                    DB::table($table)->whereIn('id', $batch)->orderBy('id')->lockForUpdate()->get(['id']);
                }
            }
            $user = User::query()->lockForUpdate()->findOrFail($employer);
            if ($user->role !== 'employer' || $user->closed_at || ! Hash::check($password, $user->password)) {
                return 'password';
            }
            $preview = $this->preview($employer);
            if ($preview['openApplications'] || $preview['incompleteOnboarding']) {
                return 'pending';
            }

            // Applicants should still see which company they applied to.
            $company = DB::table('company_profiles')->where('employer_id', $employer)->first(['name', 'logo_path']);
            $name = $company->name ?? ClosedAccount::NAME;
            $figures = $this->totals->measure($employer);
            $this->releaseAssignments($employer);
            $this->removeWorkspace($employer);
            $this->memberships($employer, $user->email)->delete();
            $this->replaceAuthor($employer, $name);
            if ($company?->logo_path !== null) {
                // The scheduler deletes queued files and retries when storage is unavailable.
                DB::table('candidate_resume_purges')->insertOrIgnore(['path' => $company->logo_path]);
            }
            DB::table('company_profiles')->where('employer_id', $employer)->delete();
            ClosedAccount::erase($user, $name);
            // Last, because closures in the same month share this row.
            $this->totals->add($figures, $reason);

            return 'closed';
        }, 3);
    }

    private function releaseAssignments(int $employer): void
    {
        $at = now('UTC')->format('Y-m-d H:i:s.u');
        $this->assignedElsewhere($employer)->select('id')->chunkById(500, function ($applications) use ($employer, $at): void {
            DB::table('application_assignments')->insert($applications->map(static fn (object $application): array => [
                'application_id' => $application->id, 'actor_id' => $employer, 'from_id' => $employer, 'to_id' => null,
                'assigned_at' => $at, 'reason' => 'manual',
            ])->all());
            DB::table('job_applications')->whereIn('id', $applications->pluck('id'))
                ->update(['assigned_recruiter_id' => null, 'assigned_by_id' => null]);
        });
    }

    private function removeWorkspace(int $employer): void
    {
        $this->listings($employer)->where('status', 'published')->update(['status' => 'closed', 'updated_at' => now()]);
        $this->listings($employer)->where('status', 'draft')
            ->whereNotExists(fn (Builder $query) => $query->from('job_applications')->whereColumn('job_listing_id', 'job_listings.id'))->delete();

        $interviews = DB::table('interviews')->whereIn('job_application_id', $this->applications($employer)->select('id'))->select('id');
        DB::table('interview_feedback')->whereIn('interview_id', $interviews)->delete();
        DB::table('interview_scorecards')->whereIn('interview_id', $interviews)->delete();
        DB::table('recruiter_notes')->whereIn('job_application_id', $this->applications($employer)->select('id'))->delete();

        foreach (['recruiting_team_activity', 'recruiting_message_templates', 'talent_memberships', 'rubric_templates', 'reassignment_plans', 'recruiter_filter_presets', 'recruiter_follow_ups'] as $table) {
            DB::table($table)->where('owner_id', $employer)->delete();
        }
        foreach (['recruiter_filter_presets', 'recruiter_follow_ups', 'recruiting_sla_deliveries'] as $table) {
            DB::table($table)->where('recruiter_id', $employer)->delete();
        }
        foreach (['job_listing_templates', 'onboarding_templates', 'assignment_rules', 'recruiting_stage_limits', 'stage_limit_history'] as $table) {
            DB::table($table)->where('employer_id', $employer)->delete();
        }
        DB::table('recruiter_availability')->where('user_id', $employer)->delete();
    }

    /** Text stays with the applicant or the other team it was written for, without the person's name. */
    private function replaceAuthor(int $employer, string $name): void
    {
        DB::table('application_messages')->where('author_id', $employer)->update(['author_name' => $name]);
        DB::table('application_message_reads')->where('user_id', $employer)->delete();
        DB::table('recruiter_notes')->where('author_id', $employer)->update(['author_name' => ClosedAccount::NAME]);
        DB::table('interview_feedback')->where('author_id', $employer)->update(['author_name' => ClosedAccount::NAME]);
        DB::table('recruiting_team_activity')->where('actor_id', $employer)->update(['actor_name' => ClosedAccount::NAME]);
    }

    private function listings(int $employer): Builder
    {
        return DB::table('job_listings')->where('employer_id', $employer);
    }

    private function applications(int $employer): Builder
    {
        return DB::table('job_applications')->whereIn('job_listing_id', $this->listings($employer)->select('id'));
    }

    private function assignedElsewhere(int $employer): Builder
    {
        return DB::table('job_applications')->where('assigned_recruiter_id', $employer)->whereIn('status', self::OPEN)
            ->whereNotIn('job_listing_id', $this->listings($employer)->select('id'));
    }

    private function memberships(int $employer, string $email): Builder
    {
        return DB::table('recruiting_team_members')->where(fn (Builder $query) => $query
            ->where('owner_id', $employer)->orWhere('member_id', $employer)->orWhere('invited_email', $email));
    }
}
