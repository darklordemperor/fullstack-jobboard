<?php

use App\Models\User;

test('rejects inverted salary bounds but accepts equal or open bounds', function () {
    $this->getJson('/api/v1/job-listings?salaryFloor=2&salaryCap=1')->assertStatus(422);
    $this->getJson('/api/v1/job-listings?salaryFloor=2&salaryCap=2')->assertOk();
    $this->getJson('/api/v1/job-listings?salaryFloor=2')->assertOk();
    $this->actingAs(User::factory()->create(['role' => 'jobseeker']))->postJson('/api/v1/jobseeker/saved-searches', ['name' => 'A', 'filters' => ['salaryFloor' => 2, 'salaryCap' => 1]])->assertStatus(422);
});
