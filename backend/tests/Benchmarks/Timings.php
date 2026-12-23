<?php

use Illuminate\Support\Facades\DB;

function percentiles(array $samples): string
{
    sort($samples);

    return implode(' ', array_map(fn ($p) => 'p'.$p.'='.round($samples[(int) ceil($p * count($samples) / 100) - 1], 2).'ms', [50, 95, 99]));
}
function measureReads(int $size, string $name, Closure $read): void
{
    $runs = (int) (getenv('BENCH_RUNS') ?: 30);
    verifyBenchmark($runs >= 3 && $runs <= 100, 'Use 3 to 100 iterations');
    $times = [];
    $phases = [];
    for ($run = 0; $run < $runs; $run++) {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $begin = hrtime(true);
        verifyBenchmark(count($read()) === ($name === 'cards' ? 1 : 20), $name);
        $times[] = (hrtime(true) - $begin) / 1e6;
        $queries = array_map(fn ($q) => [$q['query'], $q['bindings'], $q['time']], DB::getQueryLog());
        DB::disableQueryLog();
        $parts = ['totals' => 0, 'page' => 0, 'other' => 0];
        foreach ($queries as [$sql, , $ms]) {
            $kind = match (true) {
                str_contains($sql, 'membership_end'),str_contains($sql, 'count(*)') => 'totals',
                str_contains($sql, 'page_rows'),str_contains($sql, 'as career_profile') => 'page',
                default => 'other',
            };
            $parts[$kind] += $ms;
        }
        foreach ($parts as $kind => $ms) {
            $phases[$kind][] = $ms;
        }
    }
    echo "$size $name n=$runs first=".round($times[0], 2).'ms '.percentiles($times).' queries='.count($queries).PHP_EOL;
    foreach ($phases as $kind => $samples) {
        echo "$kind SQL ".percentiles($samples).PHP_EOL;
    }
    foreach ($queries as [$sql,$bindings]) {
        if (! str_starts_with(strtolower($sql), 'select')) {
            continue;
        }
        $plan = DB::select('EXPLAIN '.$sql, $bindings);
        if (getenv('BENCH_ANALYZE') === '1') {
            foreach (DB::select('EXPLAIN ANALYZE '.$sql, $bindings) as $step) {
                echo array_values((array) $step)[0].PHP_EOL;
            }
        }
        if (DB::getDriverName() === 'pgsql') {
            foreach ($plan as $step) {
                echo array_values((array) $step)[0].PHP_EOL;
            }

            continue;
        }
        echo implode(' ', array_map(fn ($p) => $p->table.':'.$p->key.':'.$p->rows, $plan)).PHP_EOL;
    }
}
