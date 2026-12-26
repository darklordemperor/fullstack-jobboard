<?php

use App\Infrastructure\Persistence\Eloquent\ClosedAccount;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\EmployerMessage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

const SHARING = '/api/v1/jobseeker/profile-sharing';
const PEOPLE = '/api/v1/people';

beforeEach(function () {
    $this->mali = User::factory()->create(['role' => 'jobseeker', 'name' => 'Mali Srisuk']);
    $this->employer = User::factory()->create(['role' => 'employer', 'name' => 'Siam Foods']);
    $this->listing = JobListing::factory()->for($this->employer, 'employer')->published()->create(['title' => 'Baker']);
    $this->person = PEOPLE.'/'.$this->mali->id;
    $this->messages = "/api/v1/employer/people/{$this->mali->id}/messages";
    Sanctum::actingAs($this->mali);
    // A profile saved before the resume had sections.
    DB::table('career_profiles')->insert(['jobseeker_id' => $this->mali->id, 'details' => json_encode([
        'skills' => ['Bread baking', 'ทำขนมปัง'], 'experience' => 'Five years in a hotel kitchen.', 'portfolioUrl' => 'https://example.com/mali',
    ])]);
});

function shareAs(User $jobseeker, string $visibility, ?int $resume = null): void
{
    Sanctum::actingAs($jobseeker);
    test()->putJson(SHARING, ['visibility' => $visibility, 'resumeId' => $resume])->assertOk()
        ->assertJsonPath('data', ['visibility' => $visibility, 'resumeId' => $resume]);
}

test('a profile is private until its owner shares it, and each setting opens it to the right accounts', function () {
    $viewers = [
        'employer' => $this->employer,
        'jobseeker' => User::factory()->create(['role' => 'jobseeker']),
        'admin' => User::factory()->create(['role' => 'admin']),
    ];
    $this->getJson(SHARING)->assertOk()->assertJsonPath('data', ['visibility' => 'private', 'resumeId' => null]);

    foreach (['private' => [], 'employers' => ['employer'], 'everyone' => ['employer', 'jobseeker', 'admin'], ' private' => []] as $visibility => $allowed) {
        shareAs($this->mali, trim($visibility));
        $this->getJson($this->person)->assertOk()->assertJsonPath('data.name', 'Mali Srisuk');
        foreach ($viewers as $role => $viewer) {
            Sanctum::actingAs($viewer);
            $open = in_array($role, $allowed, true);
            $this->getJson($this->person)->assertStatus($open ? 200 : 404);
            $this->getJson(PEOPLE)->assertOk()->assertJsonPath('data.total', $open ? 1 : 0)->assertHeader('Cache-Control', 'no-store, private');
        }
    }
});

test('a shared profile leaves out the email address and is closed to visitors and unverified accounts', function () {
    shareAs($this->mali, 'everyone');
    Sanctum::actingAs($this->employer);
    $this->getJson($this->person)->assertOk()->assertExactJson(['data' => [
        'id' => $this->mali->id, 'name' => 'Mali Srisuk', 'skills' => ['Bread baking', 'ทำขนมปัง'],
        'experience' => 'Five years in a hotel kitchen.', 'portfolioUrl' => 'https://example.com/mali',
        'headline' => null, 'province' => null, 'photoUrl' => null, 'hasResume' => false,
        'resume' => [
            'about' => ['text' => 'Five years in a hotel kitchen.'],
            'skills' => [['name' => 'Bread baking', 'level' => null], ['name' => 'ทำขนมปัง', 'level' => null]],
        ],
    ]] + $this->getJson($this->person)->json());
    $this->getJson(PEOPLE)->assertDontSee($this->mali->email);

    Sanctum::actingAs(User::factory()->unverified()->create(['role' => 'employer']));
    $this->getJson(PEOPLE)->assertForbidden();
    $this->getJson($this->person)->assertForbidden();
    $this->getJson($this->person.'/resume')->assertForbidden();

    $this->app['auth']->forgetGuards();
    $this->getJson(PEOPLE)->assertUnauthorized();
    $this->getJson($this->person)->assertUnauthorized();
});

test('suspended and closed accounts disappear from people', function () {
    shareAs($this->mali, 'everyone');
    $this->mali->forceFill(['suspended_at' => now()])->save();
    Sanctum::actingAs($this->employer);
    $this->getJson(PEOPLE)->assertJsonPath('data.total', 0);
    $this->getJson($this->person)->assertNotFound();
    $this->postJson($this->messages, ['listing' => $this->listing->id, 'message' => 'Come and bake with us.'])->assertNotFound();
});

test('people are found by name, skill and experience in any letter case, in Thai too', function (string $search, int $found) {
    shareAs($this->mali, 'everyone');
    Sanctum::actingAs($this->employer);
    $this->getJson(PEOPLE.'?'.http_build_query(['search' => $search]))->assertOk()->assertJsonPath('data.total', $found);
})->with([['MALI', 1], ['bread', 1], ['HOTEL Bread', 1], ['ขนมปัง', 1], ['plumber', 0], ['bread plumber', 0], ['%', 1], ['100%', 0]]);

test('search follows later changes of the career profile', function () {
    shareAs($this->mali, 'everyone');
    $this->putJson('/api/v1/jobseeker/online-resume/skills', ['items' => [['name' => 'Welding']]])->assertOk();
    $this->getJson(SHARING)->assertJsonPath('data.visibility', 'everyone');
    Sanctum::actingAs($this->employer);
    $this->getJson(PEOPLE.'?search=welding')->assertJsonPath('data.total', 1);
    $this->getJson(PEOPLE.'?search=baking')->assertJsonPath('data.total', 0);
});

test('only the chosen resume can be downloaded, and only while the profile is visible', function () {
    Storage::fake('local');
    config(['private-files.scan_resumes' => true]);
    $pdf = fn (string $name) => UploadedFile::fake()->createWithContent($name, "%PDF-1.4\n{$name}\n%%EOF");
    $shared = $this->postJson('/api/v1/jobseeker/resumes', ['resume' => $pdf('mali.pdf')])->assertCreated()->json('data.id');
    $other = User::factory()->create(['role' => 'jobseeker']);
    Sanctum::actingAs($other);
    $foreign = $this->postJson('/api/v1/jobseeker/resumes', ['resume' => $pdf('other.pdf')])->assertCreated()->json('data.id');

    Sanctum::actingAs($this->mali);
    $this->putJson(SHARING, ['visibility' => 'employers', 'resumeId' => $foreign])->assertJsonValidationErrors('resumeId');
    shareAs($this->mali, 'employers', $shared);

    Sanctum::actingAs($this->employer);
    $this->getJson($this->person)->assertJsonPath('data.hasResume', false);
    $this->get($this->person.'/resume')->assertNotFound();
    DB::table('private_file_scans')->update(['status' => 'clean']);
    $this->getJson($this->person)->assertJsonPath('data.hasResume', true);
    expect($this->get($this->person.'/resume')->assertOk()->assertHeader('Content-Type', 'application/pdf')->getContent())->toContain('mali.pdf');

    Sanctum::actingAs($other);
    $this->get($this->person.'/resume')->assertNotFound();

    Sanctum::actingAs($this->mali);
    $this->deleteJson("/api/v1/jobseeker/resumes/{$shared}")->assertOk();
    $this->getJson(SHARING)->assertJsonPath('data', ['visibility' => 'employers', 'resumeId' => null]);
    Sanctum::actingAs($this->employer);
    $this->get($this->person.'/resume')->assertNotFound();
});

test('an employer writes once per job and the jobseeker is notified', function () {
    Notification::fake();
    $text = ['listing' => $this->listing->id, 'message' => 'Come and bake with us.'];
    Sanctum::actingAs($this->employer);
    $this->postJson($this->messages, $text)->assertNotFound();

    shareAs($this->mali, 'employers');
    $this->postJson($this->messages, $text)->assertForbidden();
    Sanctum::actingAs($this->employer);
    $this->getJson($this->messages)->assertJsonPath('data.jobs', [['id' => $this->listing->id, 'title' => 'Baker', 'sent' => false]]);
    $this->postJson($this->messages, ['message' => 'short'] + $text)->assertJsonValidationErrors('message');
    $this->postJson($this->messages, $text)->assertCreated();
    $this->postJson($this->messages, $text)->assertConflict();
    $this->getJson($this->messages)->assertJsonPath('data.jobs.0.sent', true);

    Notification::assertSentToTimes($this->mali, EmployerMessage::class, 1);
    $notice = Notification::sent($this->mali, EmployerMessage::class)->first();
    expect($notice->toArray($this->mali))->toBe([
        'type' => 'employer_message', 'title' => 'Siam Foods wrote to you about a job',
        'message' => 'Baker: Come and bake with us.', 'url' => '/jobseeker/browse/'.$this->listing->id,
    ])->and($notice->shouldSend($this->mali, 'database'))->toBeTrue();

    shareAs($this->mali, 'private');
    expect($notice->shouldSend($this->mali, 'database'))->toBeFalse();
});

test('an employer can only write about their own open jobs, and not to someone who applied', function () {
    Notification::fake();
    shareAs($this->mali, 'employers');
    $foreign = JobListing::factory()->for(User::factory()->create(['role' => 'employer']), 'employer')->published()->create();
    $applied = JobListing::factory()->for($this->employer, 'employer')->published()->create();
    $this->postJson("/api/v1/job-listings/{$applied->id}/applications", ['coverLetter' => str_repeat('I have baked bread for many years. ', 3)])->assertCreated();

    Sanctum::actingAs($this->employer);
    foreach ([[$foreign->id, 404], [999999, 404], [$applied->id, 409]] as [$listing, $status]) {
        $this->postJson($this->messages, ['listing' => $listing, 'message' => 'Come and bake with us.'])->assertStatus($status);
    }
    Notification::assertNotSentTo($this->mali, EmployerMessage::class);
});

test('closing an account removes its shared profile and messages', function () {
    shareAs($this->mali, 'everyone');
    Sanctum::actingAs($this->employer);
    $this->postJson($this->messages, ['listing' => $this->listing->id, 'message' => 'Come and bake with us.'])->assertCreated();
    ClosedAccount::erase($this->mali);
    $this->assertDatabaseCount('profile_contacts', 0);
    $this->getJson(PEOPLE)->assertJsonPath('data.total', 0);
});
