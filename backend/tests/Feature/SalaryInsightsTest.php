<?php

use App\Models\JobListing;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->employers = User::factory()->count(4)->create(['role' => 'employer']);
    $this->jobs = function (array $middles, array $changes = [], int $companies = 4): void {
        foreach ($middles as $index => $middle) {
            JobListing::factory()->create([
                'employer_id' => $this->employers[$index % $companies]->id, 'status' => 'published', 'published_at' => now()->subMonth(), 'application_deadline' => null,
                'employment_type' => 'full_time', 'category' => 'Food', 'location' => 'Bangkok', 'salary_minimum' => $middle - 2000, 'salary_maximum' => $middle + 2000, ...$changes,
            ]);
        }
    };
    $this->read = fn (string $query = '') => $this->getJson('/api/v1/salary-insights'.$query)->assertOk();
});

it('shows the median and the middle half by category and then by location', function (): void {
    ($this->jobs)([20000, 22000, 24000, 26000, 28000, 30000, 32000, 34000]);
    ($this->jobs)([50000, 50000], ['location' => 'Chiang Mai']);

    ($this->read)()->assertJsonPath('data.categories', ['Food'])->assertJsonPath('data.minimumJobs', 5)
        ->assertJsonPath('data.groups', [['category' => 'Food', 'location' => null, 'jobs' => 10, 'low' => 24000, 'median' => 28000, 'high' => 34000]]);
    // Two jobs in Chiang Mai are too few to show.
    ($this->read)('?category=Food')->assertJsonCount(2, 'data.groups')->assertJsonPath('data.groups.0.location', null)
        ->assertJsonPath('data.groups.1', ['category' => 'Food', 'location' => 'Bangkok', 'jobs' => 8, 'low' => 22000, 'median' => 26000, 'high' => 30000]);
    ($this->read)('?category=Unknown')->assertJsonPath('data.groups', []);
});

it('shows nothing that could point to one company', function (array $middles, int $companies): void {
    ($this->jobs)($middles, companies: $companies);
    ($this->read)()->assertJsonPath('data.groups', [])->assertJsonPath('data.categories', []);
})->with(['four jobs' => [[1, 2, 3, 4], 4], 'two companies' => [[30000, 31000, 32000, 33000, 34000, 35000], 2]]);

it('shows nothing when one company has more than half of the jobs', function (): void {
    ($this->jobs)([30000, 31000, 32000, 33000]);
    ($this->read)()->assertJsonPath('data.groups', []);
    ($this->jobs)([90000, 90000, 90000, 90000], companies: 1);
    cache()->clear();
    ($this->read)()->assertJsonPath('data.groups', []);
    ($this->jobs)([40000, 41000, 42000, 43000]);
    cache()->clear();
    ($this->read)()->assertJsonPath('data.groups.0.jobs', 12);
});

it('counts only full jobs that people could see during the last year', function (): void {
    ($this->jobs)([30000, 31000, 32000, 33000, 34000]);
    foreach ([['status' => 'draft'], ['published_at' => now()->subMonths(13)], ['moderation_hidden_at' => now()], ['employment_type' => 'part_time'],
        ['employment_type' => 'internship'], ['salary_minimum' => 0, 'salary_maximum' => 0]] as $changes) {
        ($this->jobs)([99000], $changes);
    }
    ($this->jobs)([35000], ['status' => 'closed']);
    ($this->read)()->assertJsonPath('data.groups.0.jobs', 6);
});
