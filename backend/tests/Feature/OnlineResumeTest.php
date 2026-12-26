<?php

use App\Application\JobApplications\Contracts\CandidateAccountClosure;
use App\Domain\Admin\Enums\MonitoredScheduledTask;
use App\Domain\JobApplications\ValueObjects\OnlineResume;
use App\Domain\JobApplications\ValueObjects\ThaiProvinces;
use App\Domain\JobListings\Enums\EmploymentType;
use App\Http\Requests\Api\JobApplications\SaveOnlineResumeRequest;
use App\Infrastructure\Persistence\Eloquent\JobRecommendations;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;

const ONLINE_RESUME = '/api/v1/jobseeker/online-resume';

beforeEach(function () {
    $this->mali = User::factory()->create(['role' => 'jobseeker', 'name' => 'Mali Srisuk']);
    $this->employer = User::factory()->create(['role' => 'employer']);
    Sanctum::actingAs($this->mali);
});

function resumeJob(array $changes = []): array
{
    return $changes + [
        'position' => 'Baker', 'company' => 'Siam Foods', 'employmentType' => 'full_time', 'field' => 'Food', 'province' => 'Chiang Mai',
        'start' => '2021-03', 'end' => null, 'duties' => 'Bread for two hotels.', 'achievements' => null,
    ];
}

function fillResume(): void
{
    $put = fn (string $path, array $fields) => test()->putJson(ONLINE_RESUME."/$path", $fields)->assertOk();
    $put('personal', ['nameTh' => 'มะลิ ศรีสุข', 'nameEn' => 'Mali Srisuk', 'phone' => '081-234-5678', 'lineId' => 'mali.bakes', 'province' => 'Chiang Mai', 'portfolioUrl' => 'https://example.com/mali']);
    $put('about', ['goals' => ['Open my own bakery'], 'text' => 'I love sourdough.']);
    $put('work/'.Str::uuid(), resumeJob());
    $put('education/'.Str::uuid(), ['degree' => 'bachelor', 'school' => 'Chiang Mai University', 'major' => 'Food science', 'graduationYear' => 2020]);
    $put('skills', ['items' => [['name' => 'Sourdough', 'level' => 'expert']]]);
    $put('languages', ['items' => [['name' => 'English', 'listening' => 'good', 'speaking' => 'fair', 'reading' => 'good', 'writing' => 'basic']]]);
    $put('tests', ['items' => [['name' => 'TOEIC', 'score' => '780']]]);
    $put('desiredJob', ['category' => 'Food', 'locations' => ['Chiang Mai'], 'salaryMinimum' => 31234, 'salaryMaximum' => 45678, 'employmentTypes' => ['full_time'], 'available' => 'one_month']);
    $put('extras/'.Str::uuid(), ['type' => 'award', 'name' => 'Best croissant', 'start' => '2024-05']);
}

test('only the jobseeker reads and changes an online resume, one section at a time', function () {
    $this->getJson(ONLINE_RESUME)->assertOk()->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('data', OnlineResume::fromDetails([])->toArray() + ['photoUrl' => null]);
    fillResume();
    $saved = $this->getJson(ONLINE_RESUME)->assertOk()
        ->assertJsonPath('data.personal.phone', '081-234-5678')->assertJsonPath('data.about.text', 'I love sourdough.')
        ->assertJsonPath('data.work.0.company', 'Siam Foods')->assertJsonPath('data.education.0.faculty', null)
        ->assertJsonPath('data.desiredJob.salaryMinimum', 31234)->json('data');
    $this->putJson(ONLINE_RESUME.'/skills', ['items' => []])->assertOk()->assertJsonPath('data', array_replace($saved, ['skills' => []]));
    $this->putJson(ONLINE_RESUME.'/desiredJob', ['locations' => [], 'employmentTypes' => []])->assertOk()->assertJsonPath('data.desiredJob', null);

    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->getJson(ONLINE_RESUME)->assertJsonPath('data.work', []);
    Sanctum::actingAs($this->employer);
    $this->getJson(ONLINE_RESUME)->assertForbidden();
    $this->putJson(ONLINE_RESUME.'/about', ['goals' => []])->assertForbidden();
    $this->putJson(ONLINE_RESUME.'/work/'.Str::uuid(), resumeJob())->assertForbidden();
    $this->deleteJson(ONLINE_RESUME.'/work/'.$saved['work'][0]['id'])->assertForbidden();
    $this->deleteJson(ONLINE_RESUME.'/photo')->assertForbidden();
    $this->app['auth']->forgetGuards();
    $this->getJson(ONLINE_RESUME)->assertUnauthorized();
});

test('jobs are added once, changed, sorted with the newest first and removed', function () {
    [$first, $second] = [(string) Str::uuid(), (string) Str::uuid()];
    $this->putJson(ONLINE_RESUME."/work/$first", resumeJob())->assertOk();
    $this->putJson(ONLINE_RESUME."/work/$first", resumeJob(['end' => '2022-01']))->assertOk()->assertJsonCount(1, 'data.work')->assertJsonPath('data.work.0.end', '2022-01');
    $this->putJson(ONLINE_RESUME."/work/$second", resumeJob(['start' => '2022-02', 'position' => 'Head baker']))->assertJsonPath('data.work.*.id', [$second, $first]);
    $this->deleteJson(ONLINE_RESUME."/work/$second")->assertOk()->assertJsonPath('data.work.*.id', [$first]);
    foreach (range(2, OnlineResume::MAX_ENTRIES) as $ignored) {
        $this->putJson(ONLINE_RESUME.'/work/'.Str::uuid(), resumeJob())->assertOk();
    }
    $this->putJson(ONLINE_RESUME.'/work/'.Str::uuid(), resumeJob())->assertJsonValidationErrors('section');
    $this->putJson(ONLINE_RESUME."/work/$first", resumeJob(['company' => 'Changed']))->assertOk();
    $this->putJson(ONLINE_RESUME.'/skills/'.$first, resumeJob())->assertNotFound();
    $this->putJson(ONLINE_RESUME.'/work', resumeJob())->assertNotFound();
});

test('wrong values are refused', function (string $path, array $fields, string $error) {
    $this->putJson(ONLINE_RESUME.'/'.str_replace('{id}', (string) Str::uuid(), $path), $fields)->assertJsonValidationErrors($error);
})->with([
    ['personal', ['phone' => 'call me'], 'phone'],
    ['personal', ['province' => 'Atlantis'], 'province'],
    ['personal', ['portfolioUrl' => 'javascript:alert(1)'], 'portfolioUrl'],
    ['about', ['goals' => ['a', 'b', 'c']], 'goals'],
    ['work/{id}', resumeJob(['end' => '2021-02']), 'end'],
    ['work/{id}', resumeJob(['start' => '2999-01']), 'start'],
    ['work/{id}', resumeJob(['position' => '']), 'position'],
    ['education/{id}', ['degree' => 'wizard', 'school' => 'A'], 'degree'],
    ['languages', ['items' => [['name' => 'Thai']]], 'items.0.speaking'],
    ['desiredJob', ['locations' => [], 'employmentTypes' => [], 'salaryMinimum' => 5, 'salaryMaximum' => 4], 'salaryMaximum'],
    ['desiredJob', ['locations' => array_slice(array_keys(ThaiProvinces::NAMES), 0, 6), 'employmentTypes' => []], 'locations'],
    ['extras/{id}', ['type' => 'pet', 'name' => 'Cat'], 'type'],
]);

test('people never see or find the phone number, LINE ID or expected salary', function () {
    fillResume();
    $this->putJson('/api/v1/jobseeker/profile-sharing', ['visibility' => 'everyone', 'resumeId' => null])->assertOk();
    Sanctum::actingAs($this->employer);
    $page = $this->getJson("/api/v1/people/{$this->mali->id}")->assertOk()
        ->assertJsonPath('data.resume.personal', ['nameTh' => 'มะลิ ศรีสุข', 'nameEn' => 'Mali Srisuk', 'province' => 'Chiang Mai'])
        ->assertJsonPath('data.resume.desiredJob.locations', ['Chiang Mai'])->assertJsonPath('data.resume.tests.0.score', '780')
        ->assertJsonPath('data.headline', 'Baker · Siam Foods')->assertJsonPath('data.resume.about.goals', ['Open my own bakery']);
    $list = $this->getJson('/api/v1/people')->assertOk()->assertJsonPath('data.items.0.headline', 'Baker · Siam Foods')->assertJsonMissingPath('data.items.0.resume');
    foreach (['081-234-5678', 'mali.bakes', '31234', '45678'] as $secret) {
        expect($page->getContent())->not->toContain($secret)->and($list->getContent())->not->toContain($secret);
        $this->getJson("/api/v1/people?search=$secret")->assertJsonPath('data.total', 0);
    }
    foreach (['siam foods', 'เชียงใหม่', 'มะลิ', 'food science', 'croissant', 'sourdough'] as $word) {
        $this->getJson('/api/v1/people?'.http_build_query(['search' => $word]))->assertJsonPath('data.total', 1);
    }
});

test('an application includes only the chosen sections, and lists leave them out', function () {
    fillResume();
    $listing = JobListing::factory()->for($this->employer, 'employer')->published()->create();
    $application = ['coverLetter' => str_repeat('I bake every day. ', 5), 'careerProfile' => ['sections' => ['work', 'contact']]];
    $this->postJson("/api/v1/job-listings/{$listing->id}/applications", ['careerProfile' => ['sections' => ['personal']]] + $application)
        ->assertJsonValidationErrors('careerProfile.sections.0');
    $this->postJson("/api/v1/job-listings/{$listing->id}/application-draft", $application)->assertOk()->assertJsonPath('data.careerProfile.resume.contact.lineId', 'mali.bakes');
    $id = $this->postJson("/api/v1/job-listings/{$listing->id}/applications", $application)->assertCreated()->json('data.id');
    $this->putJson(ONLINE_RESUME.'/personal', [])->assertOk();

    Sanctum::actingAs($this->employer);
    $resume = $this->getJson("/api/v1/job-applications/$id")->assertOk()->assertDontSee('31234')->json('data.application.careerProfile.resume');
    expect(array_keys($resume))->toEqualCanonicalizing(['contact', 'work'])
        ->and($resume['contact'])->toEqualCanonicalizing(['phone' => '081-234-5678', 'lineId' => 'mali.bakes'])
        ->and($resume['work'][0]['company'])->toBe('Siam Foods');
    $this->getJson("/api/v1/employer/job-listings/{$listing->id}/applications")->assertOk()->assertJsonPath('data.items.0.id', $id)
        ->assertJsonMissingPath('data.items.0.careerProfile.resume');
});

test('the picture is made small, follows the sharing choice and is deleted with its owner', function () {
    $disk = Storage::fake('local');
    $upload = fn (int $width, int $height) => $this->post(ONLINE_RESUME.'/photo', ['photo' => UploadedFile::fake()->image('me.jpg', $width, $height)], ['Accept' => 'application/json']);
    $upload(2100, 20)->assertJsonValidationErrors('photo');
    $this->postJson(ONLINE_RESUME.'/photo', ['photo' => UploadedFile::fake()->create('me.pdf', 10, 'application/pdf')])->assertJsonValidationErrors('photo');
    $url = $upload(1000, 1000)->assertOk()->json('data.photoUrl');
    [$old] = $disk->allFiles('profile-photos');
    $picture = $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/webp');
    expect(getimagesizefromstring($picture->getContent())[0])->toBe(320);
    $this->get($url, ['If-None-Match' => $picture->headers->get('ETag')])->assertStatus(304);
    $upload(400, 400)->assertOk();
    $disk->assertMissing($old);
    [$path] = $disk->allFiles('profile-photos');

    $public = "/api/v1/people/{$this->mali->id}/photo";
    Sanctum::actingAs($this->employer);
    $this->get($public)->assertNotFound();
    Sanctum::actingAs($this->mali);
    $this->putJson('/api/v1/jobseeker/profile-sharing', ['visibility' => 'employers', 'resumeId' => null])->assertOk();
    Sanctum::actingAs($this->employer);
    expect($this->getJson('/api/v1/people')->json('data.items.0.photoUrl'))->toStartWith($public);
    $this->get($public)->assertOk()->assertHeader('Cache-Control', 'no-cache, private');
    Sanctum::actingAs(User::factory()->create(['role' => 'jobseeker']));
    $this->get($public)->assertNotFound();

    $this->actingAs($this->mali)->deleteJson(ONLINE_RESUME.'/photo')->assertOk()->assertJsonPath('data.photoUrl', null);
    $disk->assertMissing($path);
    $upload(300, 300)->assertOk();
    [$last] = $disk->allFiles('profile-photos');
    app(CandidateAccountClosure::class)->close($this->mali->id, 'password');
    $this->artisan(MonitoredScheduledTask::ResumePurge->value)->assertSuccessful();
    $disk->assertMissing($last);
});

test('the desired job steers recommendations with English and Thai place names', function () {
    $match = JobListing::factory()->for($this->employer, 'employer')->published()->create(['location' => 'เชียงใหม่', 'category' => 'Food', 'employment_type' => 'full_time', 'salary_minimum' => 30000, 'salary_maximum' => 40000]);
    $other = JobListing::factory()->for($this->employer, 'employer')->published()->create(['location' => 'Phuket', 'category' => 'Law', 'employment_type' => 'contract', 'salary_minimum' => 100000, 'salary_maximum' => 120000]);
    fillResume();
    $scores = array_column(app(JobRecommendations::class)->forCandidate($this->mali->id), 'score', 'id');
    expect($scores[$match->id])->toBe(60)->and($scores[$other->id])->toBe(0);
});

test('the data export has the whole resume and the picture', function () {
    Storage::fake('local');
    fillResume();
    $this->post(ONLINE_RESUME.'/photo', ['photo' => UploadedFile::fake()->image('me.png', 50, 50)])->assertOk();
    $profile = json_decode($this->get('/api/v1/jobseeker/account-export')->assertOk()->streamedContent(), true)['profile'];
    expect($profile['career']['personal']['phone'])->toBe('081-234-5678')->and($profile['photo'])->toStartWith('data:image/webp;base64,');
});

test('a long resume still fits the search column', function () {
    foreach (range(1, 20) as $ignored) {
        $this->putJson(ONLINE_RESUME.'/work/'.Str::uuid(), resumeJob(['duties' => str_repeat('ก', 2000), 'achievements' => str_repeat('ข', 2000)]))->assertOk();
    }
    expect(strlen(DB::table('career_profiles')->value('search_text')))->toBeLessThanOrEqual(60_000);
    expect(mb_strlen($this->getJson('/api/v1/jobseeker/career-profile')->json('data.experience')))->toBe(2500);
});

test('the choices match the API description', function () {
    $schemas = json_decode(file_get_contents(resource_path('openapi.json')), true)['components']['schemas'];
    $choices = fn (string $schema, string $field): array => array_values(array_filter($schemas[$schema]['properties'][$field]['enum']));
    expect($schemas['ThaiProvince']['enum'])->toBe(array_keys(ThaiProvinces::NAMES))
        ->and($choices('ResumeSkill', 'level'))->toBe(SaveOnlineResumeRequest::SKILL_LEVELS)
        ->and($choices('ResumeLanguage', 'speaking'))->toBe(SaveOnlineResumeRequest::LANGUAGE_LEVELS)
        ->and($choices('ResumeEducationFields', 'degree'))->toBe(SaveOnlineResumeRequest::DEGREES)
        ->and($choices('ResumeDesiredJob', 'available'))->toBe(SaveOnlineResumeRequest::AVAILABLE)
        ->and($choices('ResumeExtraFields', 'type'))->toBe(SaveOnlineResumeRequest::EXTRA_TYPES)
        ->and($schemas['CareerProfileFields']['properties']['sections']['items']['enum'])->toBe(OnlineResume::SHAREABLE)
        ->and($schemas['EmploymentType']['enum'])->toBe(array_column(EmploymentType::cases(), 'value'));
});
