<?php

use App\Models\JobListing;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $employer = User::factory()->create(['role' => 'employer', 'name' => 'Siam Foods']);
    $job = static fn (string $title, string $category, string $location, array $more = []) => JobListing::factory()->create([
        'employer_id' => $employer->id, 'status' => 'published', 'published_at' => now()->subDay(), 'application_deadline' => null,
        'title' => $title, 'category' => $category, 'location' => $location, ...$more,
    ]);
    $job('Laravel Developer', 'IT', 'Bangkok');
    $job('Sales Manager', 'Marketing', 'Bangkok');
    $job('พนักงานฝ่ายขายหน้าร้าน', 'ค้าปลีก', 'กรุงเทพ');
    $job('วิศวกรซอฟต์แวร์', 'ไอที', 'เชียงใหม่');
    $job('Secret Astronaut', 'Space', 'Moon', ['status' => 'draft']);
    $this->search = fn (string $keyword, array $more = []): array => $this->getJson('/api/v1/job-listings?'.http_build_query(['keyword' => $keyword, ...$more]))->assertOk()->json('data');
});

it('finds jobs in spite of typing mistakes and says what it searched for', function (string $typed, ?string $spelling, array $titles): void {
    $found = ($this->search)($typed);
    expect($found['correctedKeyword'])->toBe($spelling)->and(array_column($found['items'], 'title'))->toEqualCanonicalizing($titles);
})->with([
    'missing letter' => ['develper', 'developer', ['Laravel Developer']],
    'two letters swapped' => ['Slaes', 'sales', ['Sales Manager']],
    'one of two words' => ['laravel devloper', 'laravel developer', ['Laravel Developer']],
    'employer name' => ['siam fodos', 'siam foods', ['Laravel Developer', 'Sales Manager', 'พนักงานฝ่ายขายหน้าร้าน', 'วิศวกรซอฟต์แวร์']],
    'Thai' => ['วิศวกรซอฟแวร์', 'วิศวกรซอฟต์แวร์', ['วิศวกรซอฟต์แวร์']],
    'Thai words apart in the title' => ['พนักงานขาย', null, ['พนักงานฝ่ายขายหน้าร้าน']],
    'Thai job and place in one word' => ['พนักงานขายกรุงเทพ', null, ['พนักงานฝ่ายขายหน้าร้าน']],
    'job and place' => ['sales bangkok', null, ['Sales Manager']],
]);

it('leaves a keyword alone when no open job has a similar word', function (string $typed): void {
    expect(($this->search)($typed))->toMatchArray(['correctedKeyword' => null, 'items' => []]);
})->with(['zoologist', 'astronaut', 'abc', 'developer2027', 'laravel zoologist', '%%%%', '!_', '"']);

it('changes nothing while the keyword as typed finds jobs', function (): void {
    JobListing::query()->where('title', 'Sales Manager')->update(['title' => 'Develper']);
    expect(($this->search)('develper'))->toMatchArray(['correctedKeyword' => null])->items->toHaveCount(1);

    ($this->search)('zoologist');
    DB::enableQueryLog();
    ($this->search)('laravel');
    // Counting, reading, employer names and the two filter lists.
    expect(count(DB::getQueryLog()))->toBeLessThanOrEqual(5);
});

it('keeps the other filters', function (): void {
    expect(($this->search)('develper', ['location' => 'Phuket']))->toMatchArray(['correctedKeyword' => null, 'items' => []])
        ->and(($this->search)('develper', ['location' => 'Bangkok', 'sort' => 'relevance'])['items'])->toHaveCount(1);
});
