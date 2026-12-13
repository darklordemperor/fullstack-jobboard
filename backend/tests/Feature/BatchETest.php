<?php

use App\Infrastructure\Persistence\Eloquent\EloquentJobApplicationTimeline;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Support\Facades\DB;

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
test('timeline references resolve the exact private interview and historical offer', function () {
    $user = User::factory()->create(['role' => 'jobseeker']);
    $a = JobApplication::factory()->create(['applicant_id' => $user->id]);
    $p = '/api/v1/jobseeker/activity/'.$a->id.'?event=';
    $this->actingAs($user);
    foreach ([1, 2] as $i) {
        $interview = DB::table('interviews')->insertGetId(['job_application_id' => $a->id, 'candidate_id' => $user->id, 'employer_id' => $a->jobListing->employer_id, 'status' => 'cancelled', 'location' => 'Room '.$i, 'notes' => 'sensitive', 'duration_minutes' => 60, 'scheduled_at' => now(), 'timezone' => 'Asia/Bangkok']);
        app(EloquentJobApplicationTimeline::class)->record($a->id, 'interview_scheduled', now()->toImmutable(), interviewId: $interview);
        $event = DB::table('job_application_timeline_events')->where('interview_id', $interview)->value('id');
        $offer = DB::table('job_offers')->insertGetId(['job_application_id' => $a->id, 'offer_key' => str_repeat((string) $i, 32), 'status' => 'declined', 'sent_at' => now(), 'terms' => 'Terms '.$i]);
        $events[$i] = [$event, $offer];
    }
    foreach ($events as $i => [$event,$offer]) {
        $this->getJson($p.'activity-'.$event)->assertJsonPath('data.description', 'Room '.$i)->assertDontSee('sensitive');
        $this->getJson($p.'outcome-'.$offer)->assertJsonPath('data.description', 'Terms '.$i);
    }
    DB::table('interviews')->where('id', $interview)->delete();
    $this->getJson($p.'activity-'.$event)->assertNotFound();
    $this->actingAs(User::factory()->create(['role' => 'jobseeker']))->getJson($p.'sent-'.$offer)->assertNotFound()->assertDontSee('Terms');
});
