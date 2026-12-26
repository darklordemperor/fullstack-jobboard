<?php

use App\Models\JobListing;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('ranks jobs of the same category by location, salary and date', function (): void {
    $job = static fn (string $title, array $values = []) => JobListing::factory()->published()->create($values + [
        'title' => $title, 'category' => 'IT', 'location' => 'Bangkok', 'salary_minimum' => 30000, 'salary_maximum' => 40000,
        'application_deadline' => null, 'published_at' => '2026-12-20 00:00:00',
    ]);
    $viewed = $job('Viewed');
    $job('Elsewhere, other salary', ['location' => 'Phuket', 'salary_minimum' => 90000, 'salary_maximum' => 95000, 'published_at' => '2026-12-25 00:00:00']);
    $job('Elsewhere', ['location' => 'Phuket', 'salary_minimum' => 40000, 'salary_maximum' => 45000]);
    $job('Same city, other salary', ['salary_minimum' => 90000, 'salary_maximum' => 95000]);
    $job('Best, older', ['published_at' => '2026-12-01 00:00:00']);
    $job('Best, newer');
    $job('Other category', ['category' => 'Food']);
    $job('Closed', ['status' => 'closed']);
    $job('Hidden', ['moderation_hidden_at' => now()]);
    $job('Suspended employer', ['employer_id' => User::factory()->create(['role' => 'employer', 'suspended_at' => now()])->id]);

    $this->getJson("/api/v1/job-listings/{$viewed->id}/similar")->assertOk()->assertJsonCount(4, 'data.items');
    expect($this->getJson("/api/v1/job-listings/{$viewed->id}/similar")->json('data.items.*.title'))
        ->toBe(['Best, newer', 'Best, older', 'Same city, other salary', 'Elsewhere']);
});

it('answers with an empty list or not found', function (): void {
    $only = JobListing::factory()->published()->create(['application_deadline' => null]);
    $this->getJson("/api/v1/job-listings/{$only->id}/similar")->assertOk()->assertJsonCount(0, 'data.items');
    $this->getJson('/api/v1/job-listings/999999/similar')->assertNotFound();
    $this->getJson('/api/v1/job-listings/'.JobListing::factory()->create()->id.'/similar')->assertNotFound();
});
