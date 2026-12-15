<?php

use App\Models\User;
use Laravel\Sanctum\Sanctum;

test('templates remain private and archive without destroying versions', function () {
    $owner = User::factory()->create(['role' => 'employer']);
    Sanctum::actingAs($owner);
    $path = '/api/v1/employer/interviews/rubric-library';
    $body = ['name' => 'Engineering', 'criteria' => ['Architecture'], 'version' => 0, 'archive' => false];
    $this->postJson($path, $body)->assertOk();
    $this->postJson($path, $body)->assertConflict();
    $body['criteria'] = ['Design'];
    $body['version'] = 1;
    $this->postJson($path, $body)->assertJsonPath('data.version', 2);
    $this->getJson($path.'?search=Eng')->assertJsonPath('data.items.0.versions.0.0', 'Architecture');
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->getJson($path)->assertJsonCount(0, 'data.items');
    Sanctum::actingAs($owner);
    $body['version'] = 2;
    $body['archive'] = true;
    $this->postJson($path, $body)->assertOk();
    $this->getJson($path)->assertJsonCount(0, 'data.items');
    $this->assertDatabaseHas('rubric_templates', ['archived' => true]);
    $archive = $path.'?archived=1&search=Eng';
    $id = $this->getJson($archive)->assertJsonCount(1, 'data.items')->json('data.items.0.id');
    $restore = "$path/$id/restore";
    $this->getJson($path.'?archived=invalid')->assertUnprocessable();
    $this->postJson($restore, ['version' => 0])->assertUnprocessable();
    $this->postJson($restore, ['version' => 1])->assertConflict();
    Sanctum::actingAs(User::factory()->create(['role' => 'employer']));
    $this->getJson($archive)->assertJsonCount(0, 'data.items');
    $this->postJson($restore, ['version' => 2])->assertNotFound();
    Sanctum::actingAs($owner);
    $this->postJson($restore, ['version' => 2])->assertJsonPath('data.version', 2);
    $this->postJson($restore, ['version' => 2])->assertConflict();
    $this->getJson($archive)->assertJsonCount(0, 'data.items');
    $this->getJson($path)->assertJsonPath('data.items.0.id', $id)->assertJsonPath('data.items.0.versions', [['Architecture'], ['Design']]);
});
