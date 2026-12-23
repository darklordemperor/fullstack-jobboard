<?php

use App\Models\JobApplication;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

test('overdue work escalates once during leave and the new assignee receives the reminder', function () {
    $r = User::factory()->create(['role' => 'employer']);
    $a = JobApplication::factory()->create(['status' => 'reviewing', 'assigned_recruiter_id' => $r->id, 'status_changed_at' => now('UTC')->subHours(28)]);
    $boss = $a->jobListing->employer;
    DB::table('recruiting_team_members')->insert(['owner_id' => $boss->id, 'member_id' => $r->id, 'invited_email' => $r->email, 'manage_applications' => true, 'manage_listings' => false, 'status' => 'active']);
    Sanctum::actingAs($boss);
    $this->putJson('/api/v1/employer/workday/stage-limits', ['submitted' => 2, 'reviewing' => 1, 'shortlisted' => 3])->assertOk();
    $rules = ['timezone' => 'Asia/Bangkok', 'daysOff' => [now('Asia/Bangkok')->toDateString()]];
    DB::table('recruiter_availability')->insert(['user_id' => $r->id, 'rules' => json_encode($rules)]);
    $this->artisan('applications:send-sla-reminders')->assertSuccessful();
    $this->artisan('applications:send-sla-reminders')->assertSuccessful();
    expect($r->notifications()->count())->toBe(0);
    expect($boss->notifications()->count())->toBe(1);
    DB::table('recruiter_availability')->delete();
    $this->artisan('applications:send-sla-reminders')->assertSuccessful();
    expect($r->notifications()->count())->toBe(1);
    $this->travel(25)->hours();
    $this->artisan('applications:send-sla-reminders')->assertSuccessful();
    expect($boss->notifications()->count())->toBe(1);
    DB::table('job_applications')->where('id', $a->id)->update(['assigned_recruiter_id' => $boss->id]);
    $this->artisan('applications:send-sla-reminders')->assertSuccessful();
    expect($boss->notifications()->count())->toBe(1);
    $this->getJson('/api/v1/employer/job-listings/stage-durations')->assertJsonPath('data.stages.1.overdue', 1);
});
