<?php

use App\Models\JobApplication;
use App\Models\JobListing;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

it('seeks through ties and null timestamps and refuses a changed scope', function () {
    $a = JobApplication::factory()->create();
    $owner = $a->jobListing->employer;
    Sanctum::actingAs($owner);
    $id = DB::table('talent_memberships')->insertGetId(['candidate_id' => $a->applicant_id, 'owner_id' => $owner->id, 'application_id' => $a->id, 'expires_at' => now()->addDay()]);
    $now = now();
    $jobs = JobListing::factory()->count(42)->published()->create(['employer_id' => $owner->id]);
    foreach ($jobs as $index => $job) {
        DB::table('talent_invitations')->insert(['membership_id' => $id, 'listing_id' => $job->id, 'status' => 'accepted', 'invited_at' => $index < 23 ? $now : null]);
    }
    $url = '/api/v1/employer/talent/invitations';
    $first = $this->getJson($url)->assertOk()->json('data');
    $next = $url.'?page=2&cursor='.urlencode($first['nextCursor']);
    $this->getJson($next.'&status=pending')->assertUnprocessable();
    $this->getJson($url.'?page=2&cursor=broken')->assertUnprocessable();
    $second = $this->getJson($next)->assertOk()->json('data');
    $third = $this->getJson($url.'?page=3&cursor='.urlencode($second['nextCursor']))->assertJsonPath('data.nextCursor', null)->json('data');
    expect(array_column([...$first['items'], ...$second['items'], ...$third['items']], 'listing'))->toEqual([...range($jobs[22]->id, $jobs[0]->id), ...range($jobs[41]->id, $jobs[23]->id)]);
});
