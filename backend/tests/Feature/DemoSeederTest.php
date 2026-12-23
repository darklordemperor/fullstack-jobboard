<?php

use Database\Seeders\DemoSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

it('builds a linked bilingual preview without touching existing accounts', function () {
    if (DB::getDriverName() !== 'sqlite') {
        $this->markTestSkipped('Preview uses the isolated SQLite profile.');
    }
    Storage::fake('local');
    $this->seed(DemoSeeder::class);
    foreach ([
        'users' => 1000,
        'company_profiles' => 100,
        'job_listings' => 500,
        'job_applications' => 5000,
        'interviews' => 1000,
        'saved_job_listings' => 2000,
        'saved_job_searches' => 500,
        'career_profiles' => 800,
        'saved_resumes' => 1200,
        'application_messages' => 10000,
        'job_offers' => 300,
        'notifications' => 5000,
    ] as $table => $count) {
        $this->assertDatabaseCount($table, $count);
    }
    expect(DB::select('PRAGMA foreign_key_check'))->toBeEmpty();
    foreach (['job_applications', 'interviews', 'job_offers'] as $table) {
        expect(DB::table($table)->distinct()->count('status'))->toBe(6);
    }
    $rules = json_decode(DB::table('recruiter_availability')->value('rules'), true, flags: JSON_THROW_ON_ERROR);
    expect($rules)->toHaveKeys(['weekdays', 'daysOff', 'timezone', 'opensAt', 'closesAt', 'bufferMinutes']);
    expect(DB::table('job_listings')->whereNotNull('application_deadline')->whereRaw('length(application_deadline) <> 10')->count())->toBe(0);
    $candidate = DB::table('users')->where('email', 'seeker@jobboard.com')->value('id');
    $applications = DB::table('job_applications')->where('applicant_id', $candidate);
    expect((clone $applications)->distinct()->count('status'))->toBe(6);
    foreach (['en', 'th'] as $lang) {
        expect(Storage::disk('local')->get("demo/$candidate/$lang.pdf"))->toStartWith('%PDF-');
    }
    $messages = DB::table('application_messages')->whereIn('job_application_id', $applications->select('id'))->pluck('body')->join(' ');
    expect($messages)->toContain('ขอบคุณ')->toContain('Thanks for applying');
    expect(fn () => $this->seed(DemoSeeder::class))->toThrow(RuntimeException::class, 'empty local or testing SQLite');
    $this->assertDatabaseCount('users', 1000);
});
