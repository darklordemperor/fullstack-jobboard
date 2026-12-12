<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Infrastructure\Queue\RefreshRecommendations;
use App\Models\JobListing;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

final readonly class JobRecommendations
{
    public function __construct(private EloquentCareerProfileRepository $profiles, private EloquentSavedJobSearchRepository $searches) {}

    public static function invalidate(): void
    {
        DB::afterCommit(static fn () => Cache::put('ranking:catalog', bin2hex(random_bytes(12)), 3600));
    }

    public function forCandidate(int $user, bool $refresh = false): array
    {
        $applied = DB::table('job_applications')->where('applicant_id', $user)->select('job_listing_id');
        $hidden = DB::table('dismissed_recommendations')->where('user_id', $user)->select('job_listing_id');
        $eligible = JobListing::query()->acceptingApplications()->whereNotIn('id', $applied)->whereNotIn('id', $hidden);
        $signals = $this->signals($user);
        $fingerprint = [$signals, (clone $hidden)->orderBy('job_listing_id')->pluck('job_listing_id'), (clone $applied)->orderBy('job_listing_id')->pluck('job_listing_id'), now('Asia/Bangkok')->toDateString(), Cache::get('ranking:catalog')];
        $key = 'recommendations:v2:'.$user.':'.hash('sha256', json_encode($fingerprint, JSON_THROW_ON_ERROR));
        $cached = $refresh ? null : Cache::get($key);
        if ($cached === null) {
            $ranked = self::rank(clone $eligible, $signals);
            Cache::put($key, [$ranked, now()->timestamp], 300);
        } else {
            [$ranked,$created] = $cached;
            if (now()->timestamp - $created >= 240) {
                RefreshRecommendations::dispatch($user);
            }
        }
        $jobs = $eligible->whereIn('id', array_column($ranked, 'id'))->with('employer:id,name')->get()->keyBy('id');

        return self::present($ranked, $jobs);
    }

    private static function rank(Builder $eligible, array $signals): array
    {
        $best = [];
        if (! array_filter($signals)) {
            return $eligible->latest('published_at')->orderByDesc('id')->limit(10)->pluck('id')->map(fn ($id) => ['id' => $id, 'score' => 0, 'reasons' => []])->all();
        }
        $query = (clone $eligible)->select(['id', 'title', 'description', 'location', 'category', 'salary_minimum', 'salary_maximum', 'work_mode', 'employment_type', 'published_at'])->toBase();
        $rows = $query->getConnection()->getDriverName() === 'mysql' ? $query->lazyById(1000) : $query->cursor();
        foreach ($rows as $job) {
            $reasons = self::matches($job, $signals);
            $best[] = ['id' => $job->id, 'score' => array_sum($reasons), 'reasons' => array_keys($reasons), 'published' => $job->published_at];
            if (count($best) >= 100) {
                $best = self::top($best);
            }
        }

        return self::top($best);
    }

    private static function present(array $ranked, Collection $jobs): array
    {
        $items = [];
        foreach ($ranked as $result) {
            $job = $jobs->get($result['id']);
            if (! $job) {
                continue;
            }
            unset($result['published']);
            $items[] = $result + ['title' => $job->title, 'employer' => $job->employer->name, 'location' => $job->location,
                'salary' => ['minimum' => $job->salary_minimum, 'maximum' => $job->salary_maximum, 'currency' => $job->currency]];
        }

        return $items;
    }

    private static function top(array $rows): array
    {
        usort($rows, static fn ($a, $b) => [$b['score'], $b['published'], $b['id']] <=> [$a['score'], $a['published'], $a['id']]);

        return array_slice($rows, 0, 10);
    }

    private function signals(int $user): array
    {
        $signals = ['terms' => $this->profiles->find($user)?->skills ?? [], 'category' => [], 'location' => [], 'employment' => [], 'mode' => [], 'salary' => []];
        foreach ($this->searches->listForUser($user) as $search) {
            $filters = $search->filters();
            $signals['terms'][] = $filters['keyword'];
            $signals['category'][] = $filters['category'];
            $signals['location'][] = $filters['location'];
            $signals['mode'][] = $filters['workMode'];
            foreach ($filters['employmentTypes'] as $type) {
                $signals[$type === 'remote' ? 'mode' : 'employment'][] = $type;
            }
            if ($filters['salaryFloor'] !== null || $filters['salaryCap'] !== null) {
                $signals['salary'][] = [$filters['salaryFloor'] ?? 0, $filters['salaryCap'] ?? PHP_INT_MAX];
            }
        }
        $jobs = DB::table('job_listings')->whereNull('moderation_hidden_at')->where(function ($q) use ($user) {
            $q->whereIn('id', DB::table('saved_job_listings')->where('user_id', $user)->select('job_listing_id'))
                ->orWhereIn('id', DB::table('job_applications')->where('applicant_id', $user)->select('job_listing_id'));
        })->latest('published_at')->limit(30)->get(['category', 'location', 'employment_type', 'work_mode']);
        foreach ($jobs as $job) {
            $signals['category'][] = $job->category;
            $signals['location'][] = $job->location;
            if ($job->employment_type !== 'remote') {
                $signals['employment'][] = $job->employment_type;
            }
            $signals['mode'][] = $job->work_mode;
        }

        return array_map(static fn ($values) => array_values(array_filter($values)), $signals);
    }

    private static function matches(object $job, array $signals): array
    {
        $points = [];
        foreach ($signals['terms'] as $term) {
            if (mb_stripos($job->title.' '.$job->description, $term) !== false) {
                $points['skills'] = 30;
                break;
            }
        }
        if (in_array($job->category, $signals['category'], true)) {
            $points['category'] = 20;
        }
        foreach ($signals['salary'] as [$floor,$cap]) {
            if ($floor <= $cap && $job->salary_maximum >= $floor && $job->salary_minimum <= $cap) {
                $points['salary'] = 15;
                break;
            }
        }
        if (in_array($job->location, $signals['location'], true)) {
            $points['location'] = 15;
        }
        if (in_array($job->employment_type, $signals['employment'], true)) {
            $points['employment'] = 10;
        }
        if (in_array($job->work_mode, $signals['mode'], true)) {
            $points['mode'] = 10;
        }

        return $points;
    }

    public function dismiss(int $user, int $listing): bool
    {
        if (! JobListing::query()->acceptingApplications()->whereKey($listing)->exists()) {
            return false;
        }
        DB::table('dismissed_recommendations')->insertOrIgnore(['user_id' => $user, 'job_listing_id' => $listing]);

        return true;
    }

    public function dismissed(int $user): array
    {
        return JobListing::query()->whereNull('moderation_hidden_at')->whereIn('id', DB::table('dismissed_recommendations')->where('user_id', $user)->select('job_listing_id'))->orderBy('title')->get(['id', 'title'])->toArray();
    }

    public function restore(int $user, int $id): void
    {
        DB::table('dismissed_recommendations')->where(['user_id' => $user, 'job_listing_id' => $id])->delete();
    }
}
