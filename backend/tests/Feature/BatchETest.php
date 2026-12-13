<?php

use App\Models\JobListing;

test('analytics lookup paginates literal matches and excludes unrelated listings', function () {
    $job = JobListing::factory()->published()->create(['title' => '100% Engineer']);
    JobListing::factory()->published()->count(15)->create(['employer_id' => $job->employer_id, 'title' => $job->title]);
    JobListing::factory()->published()->create(['employer_id' => $job->employer_id, 'title' => '100X Engineer']);
    $other = JobListing::factory()->published()->create(['title' => $job->title]);
    $p = '/api/v1/employer/workday/analytics';
    $url = $p.'/listings?search=100%25';
    $this->actingAs($job->employer)->getJson($url)->assertOk()->assertJsonCount(15, 'data.items')->assertJsonPath('data.more', true)->assertJsonPath('data.items.0.id', $job->id);
    $this->getJson($url.'&page=2')->assertJsonCount(1, 'data.items')->assertJsonPath('data.more', false);
    $this->getJson($p.'?from=2026-12-01&to=2026-12-13')->assertJsonCount(0, 'data.listings');
    $this->getJson($p.'?from=2026-12-01&to=2026-12-13&listing='.$job->id)->assertJsonCount(1, 'data.listings');
    $this->getJson($url, ['X-Recruiting-Workspace' => (string) $other->employer_id])->assertForbidden();
});
