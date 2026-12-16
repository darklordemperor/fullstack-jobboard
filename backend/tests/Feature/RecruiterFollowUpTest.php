<?php

use App\Models\JobApplication;
use App\Models\User;
use App\Notifications\DeadlineNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;

it('keeps private tasks in their workspace and delivers once while still due', function () {
    Notification::fake();
    $this->travelTo(now('UTC')->startOfDay());
    $a = JobApplication::factory()->create();
    $owner = $a->jobListing->employer;
    $actor = User::factory()->create(['role' => 'employer', 'in_app_deadlines' => true]);
    DB::table('recruiting_team_members')->insert(['owner_id' => $owner->id, 'member_id' => $actor->id, 'invited_email' => $actor->email, 'manage_applications' => true, 'manage_listings' => false, 'status' => 'active']);
    $headers = ['X-Recruiting-Workspace' => $owner->id];
    $path = '/api/v1/employer/workday/follow-ups';
    $input = ['application' => $a->id, 'task' => 'Call candidate', 'priority' => 'high', 'dueAt' => now('Asia/Bangkok')->addHour()->format('Y-m-d\\TH:i')];
    Sanctum::actingAs($actor);
    $this->postJson($path, $input)->assertNotFound();
    $this->postJson($path, array_replace($input, ['dueAt' => '2001-01-01T09:00']), $headers)->assertUnprocessable();
    $id = $this->postJson($path, $input, $headers)->assertOk()->json('data.id');
    $this->getJson($path.'?application='.$a->id, $headers)->assertJsonPath('data.items.0.task', 'Call candidate')->assertJsonPath('data.items.0.dueAt', now()->addHour()->toISOString());
    $this->getJson($path)->assertJsonCount(0, 'data.items');
    Sanctum::actingAs($owner);
    $this->getJson($path)->assertJsonCount(0, 'data.items');
    $this->patchJson("$path/$id")->assertNotFound();
    $this->artisan('jobs:deadline-reminders');
    Notification::assertNothingSent();
    $this->travel(1)->hour();
    $this->artisan('jobs:deadline-reminders');
    $this->artisan('jobs:deadline-reminders');
    $sent = Notification::sent($actor, DeadlineNotification::class);
    expect($sent)->toHaveCount(1);
    $notice = $sent->first();
    expect($notice->shouldSend($actor, 'database'))->toBeTrue()->and($notice->toArray($actor)['message'])->not->toContain('Call candidate');
    DB::table('recruiting_team_members')->update(['manage_applications' => false]);
    expect($notice->shouldSend($actor, 'database'))->toBeFalse();
    DB::table('recruiting_team_members')->update(['manage_applications' => true]);
    Sanctum::actingAs($actor);
    $this->patchJson("$path/$id", [], $headers)->assertOk();
    $this->getJson($path.'?completed=1', $headers)->assertJsonCount(1, 'data.items');
    expect($notice->shouldSend($actor, 'database'))->toBeFalse();
});
