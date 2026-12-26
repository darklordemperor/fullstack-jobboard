<?php

use App\Models\JobListing;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->travelTo('2026-12-26 03:00:00');
    $this->employer = User::factory()->create(['role' => 'employer']);
    $this->header = 'Title,Description,Location,Job type,Work mode,Category,Minimum salary,Maximum salary,Openings,Closing date';
    $this->text = str_repeat('Bake bread every morning. ', 3);
    $this->send = fn (string $csv, bool $save = false) => $this->actingAs($this->employer)->post('/api/v1/employer/job-listings/import',
        ['file' => UploadedFile::fake()->createWithContent('jobs.csv', $csv)] + ($save ? ['save' => '1'] : []), ['Accept' => 'application/json']);
});

it('previews a file and then saves every row as a draft', function (): void {
    $csv = "\u{FEFF}{$this->header}\r\nBaker,\"{$this->text}\r\nSecond line, with a comma.\",Bangkok,Full time,On-site,Food,\"20,000\",25000.00,2,31/1/2570\r\n,,,,,,,,,\r\nคนขับรถ,{$this->text},เชียงใหม่,remote,,ขนส่ง,15000,18000,,\r\n";
    ($this->send)($csv)->assertOk()->assertJsonPath('data.saved', 0)->assertJsonCount(2, 'data.rows')
        ->assertJsonPath('data.rows.0', ['row' => 2, 'errors' => [], 'duplicate' => false, 'title' => 'Baker', 'location' => 'Bangkok', 'employmentType' => 'full_time',
            'workMode' => 'onsite', 'category' => 'Food', 'salaryMinimum' => '20000', 'salaryMaximum' => '25000', 'hiringTarget' => '2', 'applicationDeadline' => '2027-01-31'])
        ->assertJsonPath('data.rows.1.row', 4);
    expect(JobListing::query()->count())->toBe(0);

    ($this->send)($csv, true)->assertCreated()->assertJsonPath('data.saved', 2);
    $baker = JobListing::query()->where('title', 'Baker')->sole();
    expect($baker->status->value)->toBe('draft')->and($baker->employer_id)->toBe($this->employer->id)
        ->and($baker->description)->toContain("\nSecond line, with a comma.")->and($baker->salary_minimum)->toBe(20000)
        ->and($baker->hiring_target)->toBe(2)->and($baker->application_deadline)->toBe('2027-01-31')->and($baker->work_mode)->toBe('onsite');
    expect(JobListing::query()->where('title', 'คนขับรถ')->sole()->work_mode)->toBe('remote');

    ($this->send)($csv)->assertOk()->assertJsonPath('data.rows.0.duplicate', true);
});

it('names the fields to correct and saves nothing while one row is wrong', function (): void {
    $csv = "{$this->header}\nBaker,{$this->text},Bangkok,full_time,,Food,20000,25000,,\n,Short,Bangkok,sometimes,home,Food,30000,abc,0,2020-01-01";
    $errors = ($this->send)($csv)->assertOk()->json('data.rows.1.errors');
    expect($errors)->toEqualCanonicalizing(['title', 'description', 'employmentType', 'workMode', 'salaryMaximum', 'hiringTarget', 'applicationDeadline']);
    ($this->send)($csv, true)->assertUnprocessable()->assertJsonValidationErrors('file');
    expect(JobListing::query()->count())->toBe(0);
});

it('reads files from Excel in Thailand', function (): void {
    $thai = static fn (string $text): string => preg_replace_callback('/[\x{0E01}-\x{0E5B}]/u', static fn (array $m): string => chr(mb_ord($m[0]) - 0x0E00 + 0xA0), $text);
    $csv = $thai(str_replace(',', ';', $this->header)."\r\nคนทำขนมปัง;".str_repeat('อบขนมปังทุกเช้า ', 5).';กรุงเทพ;full-time;hybrid;อาหาร;20000;25000;;2027-1-5');
    ($this->send)($csv)->assertOk()->assertJsonPath('data.rows.0.title', 'คนทำขนมปัง')->assertJsonPath('data.rows.0.errors', [])
        ->assertJsonPath('data.rows.0.applicationDeadline', '2027-01-05');
});

it('refuses files it cannot use', function (string $csv, string $message): void {
    ($this->send)(str_replace('HEADER', $this->header, $csv))->assertUnprocessable()->assertJsonPath('errors.file.0', $message);
})->with([
    'missing columns' => ["Title,Location\nBaker,Bangkok", 'The file needs these columns: description, job type, category, minimum salary, maximum salary.'],
    'no jobs' => ["HEADER\n,,,\n", 'The file has no jobs.'],
    'too many jobs' => ["HEADER\n".str_repeat("Baker\n", 101), 'The file has more than 100 jobs.'],
    'unknown letters' => ["HEADER\nBaker \xFE,", 'The text in this file could not be read. Save it as "CSV UTF-8" and try again.'],
]);

it('is for employers only', function (): void {
    $this->employer = User::factory()->create(['role' => 'jobseeker']);
    ($this->send)("{$this->header}\n")->assertForbidden();
});
