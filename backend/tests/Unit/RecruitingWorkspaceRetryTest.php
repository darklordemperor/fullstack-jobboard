<?php

use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

// RefreshDatabase would hold an outer transaction, and Laravel only retries at the outermost level.
pest()->extend(TestCase::class);

beforeEach(function () {
    $this->artisan('migrate')->assertSuccessful();
});

// These rows are committed, so on MySQL and PostgreSQL they would reach the next test.
afterEach(function () {
    foreach (['cache', 'recruiting_team_activity', 'users'] as $table) {
        DB::table($table)->delete();
    }
});

function failingWorkspaceWrite(int $failures, string $message, int &$runs): void
{
    Route::post('/api/v1/workspace-retry', function () use ($failures, $message, &$runs) {
        return DB::transaction(function () use ($failures, $message, &$runs) {
            $runs++;
            DB::table('cache')->insert(['key' => "run-{$runs}", 'value' => '', 'expiration' => 0]);
            if ($runs <= $failures) {
                throw new QueryException('mysql', 'update job_applications', [], new PDOException($message));
            }

            return ApiResponse::success(['id' => 1]);
        }, attempts: 3);
    })->middleware(RecruitingWorkspaceAccess::class.':applications');
}

test('a workspace write is retried after a deadlock and keeps only the successful attempt', function () {
    $monitoring = captureMonitoring();
    $runs = 0;
    failingWorkspaceWrite(1, 'SQLSTATE[40001]: Serialization failure: 1213 Deadlock found when trying to get lock', $runs);

    $this->actingAs(User::factory()->create(['role' => 'employer']))
        ->postJson('/api/v1/workspace-retry')->assertOk();

    expect($monitoring())->toBe([['warning', 'database.transaction_conflict', [
        'connection' => DB::connection()->getName(), 'attempt' => 1, 'max_attempts' => 3, 'retrying' => true,
    ]]]);
    expect($runs)->toBe(2)
        ->and(DB::table('cache')->pluck('key')->all())->toBe(['run-2'])
        ->and(DB::table('recruiting_team_activity')->count())->toBe(1);
});

test('a workspace write stops after three deadlocked attempts', function () {
    $runs = 0;
    failingWorkspaceWrite(5, 'SQLSTATE[40001]: Serialization failure: 1213 Deadlock found when trying to get lock', $runs);

    $this->actingAs(User::factory()->create(['role' => 'employer']))
        ->postJson('/api/v1/workspace-retry')->assertServerError()->assertJsonPath('success', false);

    expect($runs)->toBe(3)
        ->and(DB::table('cache')->count())->toBe(0)
        ->and(DB::table('recruiting_team_activity')->count())->toBe(0);
});

test('a workspace write is not retried after an unrelated database error', function () {
    $runs = 0;
    failingWorkspaceWrite(1, 'SQLSTATE[42S22]: Column not found', $runs);

    $this->actingAs(User::factory()->create(['role' => 'employer']))
        ->postJson('/api/v1/workspace-retry')->assertServerError();

    expect($runs)->toBe(1);
});
