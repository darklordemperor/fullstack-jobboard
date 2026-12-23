<?php

use App\Infrastructure\Persistence\Eloquent\JobRecommendations;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Support\Facades\DB;

test('recommendation scale and warm ranking parity', function () {
    $owner = User::factory()->create(['role' => 'employer']);
    $user = User::factory()->create(['role' => 'jobseeker']);
    DB::table('career_profiles')->insert(['jobseeker_id' => $user->id, 'details' => json_encode(['skills' => ['Laravel']])]);
    $row = JobListing::factory()->published()->make(['employer_id' => $owner->id, 'title' => 'General', 'description' => str_repeat('General ', 30)])->getAttributes();
    $service = app(JobRecommendations::class);
    foreach ([10000, 100000] as $size) {
        $remaining = $size - 1 - JobListing::count();
        while ($remaining > 0) {
            $count = min($remaining, 250);
            DB::table('job_listings')->insert(array_fill(0, $count, $row));
            $remaining -= $count;
        }
        $best = JobListing::factory()->published()->create(['title' => 'Laravel', 'employer_id' => $owner->id, 'published_at' => now()]);
        $start = hrtime(true);
        $cold = $service->forCandidate($user->id);
        $warm = hrtime(true);
        $again = $service->forCandidate($user->id);
        printf("Scale %d cold %.1f ms warm %.1f ms\n", $size, ($warm - $start) / 1e6, (hrtime(true) - $warm) / 1e6);
        expect($again)->toBe($cold)->and($cold[0]['id'])->toBe($best->id)->and($cold[0]['reasons'])->toContain('skills');
        $best->update(['status' => 'closed']);
    }
})->skip(getenv('BENCHMARK_RECOMMENDATIONS') !== '1');
