<?php

/**
 * Prepares and weighs the requests that scripts/measure-latency.sh times.
 *
 * php tests/Benchmarks/Site.php seed   fills an empty database and prints the k6 settings
 * php tests/Benchmarks/Site.php weigh  prints the bytes each response sends
 */

use App\Domain\JobListings\Entities\CompanyProfile;
use App\Domain\JobListings\Repositories\CompanyProfileRepository;
use App\Domain\JobListings\ValueObjects\CompanyLogo;
use App\Infrastructure\Storage\CompanyLogoImages;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

require __DIR__.'/BenchmarkBoot.php';

const LISTINGS = 10000;
const EMPLOYERS = 200;

/** A colourful PNG that compresses about as badly as a photo, made without an image extension. */
function samplePng(int $side): string
{
    mt_srand(7);
    $rows = '';
    for ($y = 0; $y < $side; $y++) {
        $rows .= "\0";
        for ($x = 0; $x < $side; $x++) {
            $noise = mt_rand(0, 3);
            $rows .= chr(($x * 255 / $side + $noise) % 256).chr(($y * 255 / $side + $noise) % 256).chr((($x + $y) / 8 + $noise) % 256);
        }
    }
    $chunk = static fn (string $type, string $data): string => pack('N', strlen($data)).$type.$data.pack('N', crc32($type.$data));

    return "\x89PNG\r\n\x1a\n".$chunk('IHDR', pack('NNCCCCC', $side, $side, 8, 2, 0, 0, 0)).$chunk('IDAT', gzcompress($rows, 9)).$chunk('IEND', '');
}

function seedSite(): void
{
    verifyBenchmark(DB::connection()->getSchemaBuilder()->getTables() === [], 'Use an empty project');
    verifyBenchmark(Artisan::call('migrate', ['--force' => true]) === 0, Artisan::output());
    User::factory()->create(['role' => 'admin', 'email' => 'admin@example.test']);
    $first = User::factory()->count(EMPLOYERS)->create(['role' => 'employer'])->first()->id;
    $candidate = User::factory()->create(['role' => 'jobseeker', 'email' => 'candidate@example.test'])->id;

    $text = str_repeat('Build and support the services that customers use every day, together with a small team. ', 18);
    foreach (array_chunk(range(0, LISTINGS - 1), 500) as $numbers) {
        DB::table('job_listings')->insert(array_map(static fn (int $n): array => [
            'employer_id' => $first + $n % EMPLOYERS,
            'title' => ['Laravel Developer', 'Accountant', 'Product Designer', 'พนักงานฝ่ายขาย', 'Nurse'][$n % 5]." $n",
            'description' => $text.$n,
            'location' => ['Bangkok', 'Chiang Mai', 'Nonthaburi', 'Remote'][$n % 4],
            'employment_type' => ['full_time', 'part_time', 'contract', 'remote'][$n % 4],
            'category' => ['IT', 'Finance', 'Design', 'Marketing', 'Operations'][$n % 5],
            'salary_minimum' => 25000 + $n % 50 * 1000, 'salary_maximum' => 60000 + $n % 50 * 1000, 'currency' => 'THB',
            'status' => 'published', 'published_at' => $at = now()->subMinutes($n * 4), 'created_at' => $at, 'updated_at' => $at,
        ], $numbers));
    }
    foreach (array_chunk(range(0, LISTINGS - 1), 500) as $numbers) {
        DB::table('users')->insert(array_map(static fn (int $n): array => [
            'name' => "Candidate $n", 'email' => "candidate$n@example.test", 'password' => 'disabled', 'role' => 'jobseeker',
            'created_at' => $at = now()->subMinutes($n * 20), 'updated_at' => $at,
        ], $numbers));
    }
    // Half of the applications belong to the first employer, whose analytics page is timed.
    $own = DB::table('job_listings')->where('employer_id', $first)->orderBy('id')->pluck('id')->all();
    $all = DB::table('job_listings')->orderBy('id')->pluck('id')->all();
    foreach (DB::table('users')->where('id', '>', $candidate)->orderBy('id')->pluck('id')->chunk(500) as $ids) {
        DB::table('job_applications')->insert($ids->map(static fn (int $id, int $n): array => [
            'job_listing_id' => $n % 2 ? $all[$n] : $own[$n % count($own)], 'applicant_id' => $id, 'cover_letter' => 'Synthetic',
            'status' => ['submitted', 'reviewing', 'shortlisted', 'rejected', 'hired'][$n % 5], 'source' => 'search',
            'created_at' => $at = now()->subMinutes($n * 4 + 60), 'updated_at' => $at, 'status_changed_at' => $at->copy()->addHour(),
        ])->values()->all());
    }
    $upload = new CompanyLogo(samplePng(512), 'image/png');
    $logo = app(CompanyLogoImages::class)->shrink($upload);
    foreach (range($first, $first + EMPLOYERS - 1) as $employer) {
        app(CompanyProfileRepository::class)->save(
            new CompanyProfile($employer, "Company $employer", 'A synthetic company.', null), $logo, false,
        );
    }
    DB::statement('ANALYZE TABLE users, job_listings, job_applications');

    $token = static fn (int $id): string => User::query()->findOrFail($id)->createToken('site-benchmark', ['*'], now()->addHour())->plainTextToken;
    file_put_contents('/tmp/site.json', json_encode($settings = [
        'company' => $first, 'job' => $own[0], 'from' => now()->subDays(29)->toDateString(), 'to' => now()->toDateString(),
        'admin' => $token(User::query()->where('role', 'admin')->value('id')), 'employer' => $token($first), 'candidate' => $token($candidate),
        'upload' => strlen($upload->contents), 'logo' => strlen($logo->contents),
    ], JSON_THROW_ON_ERROR));
    echo json_encode($settings, JSON_THROW_ON_ERROR);
}

function weighSite(): void
{
    $settings = json_decode(file_get_contents('/tmp/site.json'), true, flags: JSON_THROW_ON_ERROR);
    $pages = json_decode(file_get_contents(__DIR__.'/site.json'), true, flags: JSON_THROW_ON_ERROR);
    echo '| Request | Plain bytes | Sent bytes |'.PHP_EOL.'| --- | ---: | ---: |'.PHP_EOL;
    foreach ($pages as $page) {
        $path = preg_replace_callback('/\{(\w+)\}/', static fn (array $key): string => $settings[$key[1]], $page['path']);
        $sizes = [];
        foreach (['identity', 'gzip'] as $encoding) {
            $headers = ['Accept: application/json', "Accept-Encoding: $encoding", 'Connection: close'];
            if (isset($page['as'])) {
                $headers[] = 'Authorization: Bearer '.$settings[$page['as']];
            }
            $body = file_get_contents('http://127.0.0.1'.$path, context: stream_context_create(['http' => ['header' => $headers]]));
            verifyBenchmark($body !== false && $body !== '', "No response from $path");
            $sizes[] = number_format(strlen($body));
        }
        echo "| {$page['name']} | $sizes[0] | $sizes[1] |".PHP_EOL;
    }
}

match ($argv[1] ?? '') {
    'seed' => seedSite(),
    'weigh' => weighSite(),
    default => throw new RuntimeException('Use seed or weigh'),
};
