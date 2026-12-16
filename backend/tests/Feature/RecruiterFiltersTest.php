<?php

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

test('recruiter filters are private per workspace and area', function () {
    $a = User::factory()->create(['role' => 'employer']);
    $b = User::factory()->create(['role' => 'employer']);
    DB::table('recruiting_team_members')->insert(['owner_id' => $b->id, 'member_id' => $a->id, 'invited_email' => $a->email, 'manage_applications' => true, 'manage_listings' => false, 'status' => 'active']);
    Sanctum::actingAs($a);
    $path = '/api/v1/employer/workday/filters';
    $data = ['area' => 'pool', 'name' => 'QA', 'filters' => ['skill' => 'PHP']];
    $this->postJson($path, array_replace($data, ['filters' => ['page' => '3']]))->assertUnprocessable();
    $this->postJson($path, $data)->assertOk();
    $this->postJson($path, $data)->assertConflict();
    $id = $this->getJson($path.'?area=pool')->assertJsonPath('data.items.0.filters.skill', 'PHP')->json('data.items.0.id');
    $this->getJson($path.'?area=invitations')->assertJsonCount(0, 'data.items');
    $this->getJson($path.'?area=pool', ['X-Recruiting-Workspace' => $b->id])->assertOk()->assertJsonCount(0, 'data.items');
    $this->patchJson("$path/$id", ['area' => 'pool', 'name' => 'QA2'])->assertJsonPath('data.items.0.name', 'QA2');
    $this->postJson($path, $data)->assertOk();
    $this->patchJson("$path/$id", ['area' => 'pool', 'name' => 'QA'])->assertConflict();
    Sanctum::actingAs($b);
    $this->deleteJson("$path/$id", ['area' => 'pool'])->assertNotFound();
    Sanctum::actingAs($a);
    $this->deleteJson("$path/$id", ['area' => 'pool'])->assertJsonCount(1, 'data.items');
});
