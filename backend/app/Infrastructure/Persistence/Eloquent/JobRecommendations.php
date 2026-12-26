<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobApplications\ValueObjects\ThaiProvinces;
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
        DB::afterCommit(static fn () => Cache::forever('ranking:catalog', bin2hex(random_bytes(12))));
    }

    public static function catalogVersion(): string
    {
        return (string) Cache::get('ranking:catalog');
    }

    public function forCandidate(int $user, bool $refresh = false): array
    {
        $applied = DB::table('job_applications')->where('applicant_id', $user)->select('job_listing_id');
        $hidden = DB::table('dismissed_recommendations')->where('user_id', $user)->select('job_listing_id');
        $eligible = JobListing::query()->acceptingApplications()->whereNotIn('id', $applied)->whereNotIn('id', $hidden);
        $signals = $this->signals($user);
        $fingerprint = [$signals, (clone $hidden)->orderBy('job_listing_id')->pluck('job_listing_id'), (clone $applied)->orderBy('job_listing_id')->pluck('job_listing_id'), now('Asia/Bangkok')->toDateString(), self::catalogVersion()];
        $key = 'recommendations:v3:'.$user.':'.hash('sha256', json_encode($fingerprint, JSON_THROW_ON_ERROR));
        $cached = Cache::get($key);
        if ($cached === null || $refresh) {
            $observed = $cached[2] ?? null;
            $cached = Cache::lock($key.':lock', 120)->block(30, static function () use ($key, $observed, $eligible, $signals) {
                $latest = Cache::get($key);
                if ($latest !== null && $latest[2] !== $observed) {
                    return $latest;
                }
                $result = [self::rank(clone $eligible, $signals), now()->timestamp, bin2hex(random_bytes(8))];
                Cache::put($key, $result, 300);

                return $result;
            });
        } elseif (now()->timestamp - $cached[1] >= 240) {
            RefreshRecommendations::dispatch($user);
        }
        $ranked = $cached[0];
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
        // Keep the ten newest zero-score candidates as well as every possible positive match.
        if ($query->getConnection()->getDriverName() === 'mysql') {
            // A perfect score cannot be beaten. Newer rows also win every equal-score tie.
            $ordered = (clone $query)->latest('published_at')->orderByDesc('id');
            $recent = (clone $ordered)->limit(96)->get();
            // For combined searches, inspect the newest rows satisfying all structured
            // signals first. The exact PHP scorer still has to confirm ten perfect hits.
            $probe = $recent;
            if ($signals['salary'] && $signals['location'] && $signals['mode']) {
                $probe = $ordered->whereIn('location', $signals['location'])
                    ->whereIn('work_mode', $signals['mode'])
                    ->where(function ($ranges) use ($signals) {
                        foreach ($signals['salary'] as [$floor, $cap]) {
                            $ranges->orWhere(fn ($range) => $range->where('salary_maximum', '>=', $floor)
                                ->where('salary_minimum', '<=', $cap));
                        }
                    })->limit(96)->get();
            }
            $weights = ['terms' => 30, 'category' => 20, 'salary' => 15, 'location' => 15, 'employment' => 10, 'mode' => 10];
            $maximum = array_sum(array_intersect_key($weights, array_filter($signals)));
            $perfect = [];
            foreach ($probe as $job) {
                $points = self::matches($job, $signals);
                if (array_sum($points) === $maximum) {
                    $perfect[] = ['id' => $job->id, 'score' => $maximum, 'reasons' => array_keys($points), 'published' => $job->published_at];
                    if (count($perfect) === 10) {
                        return $perfect;
                    }
                }
            }
            $newest = $recent->take(10)->pluck('id');
            $query->where(static function ($q) use ($signals, $newest) {
                $q->whereIn('id', $newest);
                foreach (['category' => 'category', 'location' => 'location', 'employment' => 'employment_type', 'mode' => 'work_mode'] as $signal => $column) {
                    if ($signals[$signal]) {
                        $q->orWhereIn($column, array_unique($signals[$signal]));
                    }
                }
                foreach ($signals['salary'] as [$floor,$cap]) {
                    if ($floor <= $cap) {
                        $q->orWhere(fn ($s) => $s->where('salary_maximum', '>=', $floor)->where('salary_minimum', '<=', $cap));
                    }
                }
                if ($signals['terms']) {
                    foreach (array_unique($signals['terms']) as $term) {
                        // A Thai substring must occur literally. For English, keep a necessary
                        // ASCII substring, avoiding k and s (Kelvin sign and long s fold to these).
                        // Unrecognised scripts fall back to the full PHP scorer.
                        if (preg_match('/[ก-๛]+/u', $term, $match)) {
                            $q->orWhereRaw("locate(cast(? as binary),cast(concat(title,' ',description) as binary))>0", [$match[0]]);
                        } elseif (preg_match_all('/[a-jl-rt-z0-9]+/', strtolower($term), $parts)) {
                            $pieces = $parts[0];
                            usort($pieces, static fn ($a, $b) => strlen($b) <=> strlen($a));
                            $q->orWhereRaw("locate(cast(? as binary),cast(lower(concat(title,' ',description)) as binary))>0", [$pieces[0]]);
                        } else {
                            $q->orWhereRaw('1=1');
                            break;
                        }
                    }
                }
            });
        }
        foreach ($query->cursor() as $job) {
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
        $desired = $this->profiles->resume($user)->desiredJob();
        if ($desired !== null) {
            $signals['category'][] = $desired['category'];
            $signals['location'] = array_merge(...array_map(ThaiProvinces::spellings(...), $desired['locations']));
            foreach ($desired['employmentTypes'] as $type) {
                $signals[$type === 'remote' ? 'mode' : 'employment'][] = $type;
            }
            if ($desired['salaryMinimum'] !== null || $desired['salaryMaximum'] !== null) {
                $signals['salary'][] = [$desired['salaryMinimum'] ?? 0, $desired['salaryMaximum'] ?? PHP_INT_MAX];
            }
        }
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
        $history = DB::table('saved_job_listings')->where('user_id', $user)->select('job_listing_id')
            ->union(DB::table('job_applications')->where('applicant_id', $user)->select('job_listing_id'));
        $jobs = DB::table('job_listings')->joinSub($history, 'history', 'history.job_listing_id', '=', 'job_listings.id')
            ->whereNull('moderation_hidden_at')->latest('published_at')->orderByDesc('job_listings.id')->limit(30)->get(['category', 'location', 'employment_type', 'work_mode']);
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
