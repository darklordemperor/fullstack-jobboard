<?php

use App\Models\JobApplication;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

test('consents are private, renewable and exported without recruiter notes', function () {
    $a = JobApplication::factory()->create();
    Sanctum::actingAs($a->applicant);
    $path = '/api/v1/jobseeker/consents';
    $this->postJson("/api/v1/jobseeker/applications/{$a->id}/talent")->assertOk();
    $id = $this->getJson($path)->assertJsonPath('data.items.0.days', 90)->json('data.items.0.id');
    DB::table('talent_memberships')->update(['notes' => 'internal secret', 'consented_at' => null]);
    $this->travel(10)->days();
    $this->getJson($path)->assertJsonPath('data.items.0.days', 80);
    $export = $this->getJson('/api/v1/jobseeker/account-export')->assertOk()->streamedContent();
    expect($export)->not->toContain('internal secret');
    expect(json_decode($export, true)['consents'][0]['id'])->toBe($id);
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->deleteJson("$path/$id")->assertNotFound();
    Sanctum::actingAs($a->applicant);
    $this->putJson("$path/$id")->assertOk();
    $this->getJson($path)->assertJsonPath('data.items.0.days', 90);
    $this->travel(91)->days();
    $this->putJson("$path/$id")->assertNotFound();
});
