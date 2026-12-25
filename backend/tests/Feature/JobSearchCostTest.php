<?php

use App\Models\JobListing;
use App\Models\User;
use Illuminate\Support\Facades\DB;

function searchQueries(): array
{
    DB::flushQueryLog();
    DB::enableQueryLog();
    test()->getJson('/api/v1/job-listings')->assertOk();
    DB::disableQueryLog();

    return array_column(DB::getQueryLog(), 'query');
}

test('job search reuses its filter choices and never reads the long texts', function () {
    JobListing::factory()->published()->create(['location' => 'Bangkok', 'category' => 'IT']);

    $first = searchQueries();
    $second = searchQueries();

    expect(array_filter($first, fn (string $sql) => str_contains($sql, 'distinct')))->toHaveCount(2)
        ->and(array_filter($second, fn (string $sql) => str_contains($sql, 'distinct')))->toBeEmpty();
    foreach ($second as $sql) {
        expect($sql)->not->toContain('job_listings".*')->not->toContain('job_listings`.*');
    }
});

test('filter choices follow published, closed and suspended jobs at once', function () {
    $locations = fn (): array => $this->getJson('/api/v1/job-listings')->assertOk()->json('data.facets.locations');
    $employer = User::factory()->create(['role' => 'employer']);
    $job = JobListing::factory()->for($employer, 'employer')->published()->create(['location' => 'Bangkok']);
    expect($locations())->toBe(['Bangkok']);

    JobListing::factory()->for($employer, 'employer')->published()->create(['location' => 'Phuket']);
    expect($locations())->toBe(['Bangkok', 'Phuket']);

    $job->update(['status' => 'closed']);
    expect($locations())->toBe(['Phuket']);

    $employer->update(['suspended_at' => now()]);
    expect($locations())->toBe([]);
});
