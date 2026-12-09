<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Domain\JobApplications\Repositories\JobHiringFunnelRepository;
use App\Domain\JobApplications\ValueObjects\JobHiringFunnel;
use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

final class EloquentJobHiringFunnelRepository implements JobHiringFunnelRepository
{
    public function forListing(int $listingId, ?DateTimeImmutable $from, ?DateTimeImmutable $until): JobHiringFunnel
    {
        return $this->summarize(DB::table('job_applications as applications')
            ->where('applications.job_listing_id', $listingId), $from, $until);
    }

    public function forWorkspace(int $employerId, ?DateTimeImmutable $from, ?DateTimeImmutable $until): JobHiringFunnel
    {
        return $this->summarize(DB::table('job_applications as applications')
            ->join('job_listings', 'job_listings.id', '=', 'applications.job_listing_id')
            ->where('job_listings.employer_id', $employerId), $from, $until);
    }

    private function summarize(Builder $cohort, ?DateTimeImmutable $from, ?DateTimeImmutable $until): JobHiringFunnel
    {
        $utc = new DateTimeZone('UTC');
        $counts = array_fill_keys([
            'applications', 'reviewed', 'shortlisted', 'interviews', 'offers', 'hires',
            'rejections', 'withdrawals', 'offeredAfterInterview', 'hiredAfterOffer',
        ], 0);
        $secondsToHire = 0;
        $timedHires = 0;

        $cohort
            ->when($from, fn ($query) => $query->where('applications.created_at', '>=', $from->setTimezone($utc)))
            ->when($until, fn ($query) => $query->where('applications.created_at', '<', $until->setTimezone($utc)))
            ->select('applications.id', 'applications.created_at', 'applications.status_changed_at', 'applications.status')
            ->selectRaw('EXISTS (SELECT 1 FROM job_application_timeline_events WHERE job_application_id = applications.id AND type = ?) AS reviewed', ['application_reviewing'])
            ->selectRaw('EXISTS (SELECT 1 FROM job_application_timeline_events WHERE job_application_id = applications.id AND type = ?) AS shortlisted', ['application_shortlisted'])
            ->selectRaw('EXISTS (SELECT 1 FROM interviews WHERE job_application_id = applications.id) AS interviewed')
            ->selectRaw('EXISTS (SELECT 1 FROM job_offers WHERE job_application_id = applications.id) AS offered')
            ->selectRaw('EXISTS (
                SELECT 1 FROM job_offers AS offers
                WHERE offers.job_application_id = applications.id AND EXISTS (
                    SELECT 1 FROM interviews WHERE interviews.job_application_id = applications.id AND interviews.created_at <= offers.sent_at
                )
            ) AS offered_after_interview');

        foreach ($cohort->lazyById(500, 'applications.id', 'id') as $row) {
            $status = JobApplicationStatus::from($row->status);
            $reviewed = (bool) $row->reviewed || $status === JobApplicationStatus::Reviewing;
            $interviewed = (bool) $row->interviewed;
            $offered = (bool) $row->offered;
            $hired = $status === JobApplicationStatus::Hired;
            $shortlisted = (bool) $row->shortlisted || $status === JobApplicationStatus::Shortlisted || $interviewed || $offered || $hired;

            $counts['applications']++;
            $counts['reviewed'] += (int) $reviewed;
            $counts['shortlisted'] += (int) $shortlisted;
            $counts['interviews'] += (int) $interviewed;
            $counts['offers'] += (int) $offered;
            $counts['hires'] += (int) $hired;
            $counts['rejections'] += (int) ($status === JobApplicationStatus::Rejected);
            $counts['withdrawals'] += (int) ($status === JobApplicationStatus::Withdrawn);
            $counts['offeredAfterInterview'] += (int) $row->offered_after_interview;
            $counts['hiredAfterOffer'] += (int) ($hired && $offered);

            if ($hired && $row->status_changed_at !== null) {
                $submittedAt = new DateTimeImmutable($row->created_at, $utc);
                $hiredAt = new DateTimeImmutable($row->status_changed_at, $utc);
                if ($hiredAt >= $submittedAt) {
                    $secondsToHire += $hiredAt->getTimestamp() - $submittedAt->getTimestamp();
                    $timedHires++;
                }
            }
        }

        return new JobHiringFunnel(...($counts + ['averageDaysToHire' => $timedHires === 0 ? null : round($secondsToHire / $timedHires / 86400, 1)]));
    }
}
