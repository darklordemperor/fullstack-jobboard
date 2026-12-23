<?php

namespace App\Infrastructure\Monitoring;

use Illuminate\Database\Connection;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Http\Events\RequestHandled;
use Illuminate\Queue\Events\JobFailed;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;

/** Writes operational events without request data, query values or exception messages. */
final class ProductionMonitor
{
    public static function useMonitoredConnections(): void
    {
        foreach (['mysql' => MonitoredMySqlConnection::class, 'pgsql' => MonitoredPostgresConnection::class, 'sqlite' => MonitoredSQLiteConnection::class] as $driver => $connection) {
            Connection::resolverFor($driver, fn ($pdo, $database, $prefix, $config) => new $connection($pdo, $database, $prefix, $config));
        }
    }

    public function listen(): void
    {
        Event::listen(RequestHandled::class, $this->requestHandled(...));
        Queue::failing($this->jobFailed(...));
        DB::listen($this->queryExecuted(...));
    }

    public function transactionConflict(string $connection, int $attempt, int $maxAttempts): void
    {
        $this->write('warning', 'database.transaction_conflict', [
            'connection' => $connection,
            'attempt' => $attempt,
            'max_attempts' => $maxAttempts,
            'retrying' => $attempt < $maxAttempts,
        ]);
    }

    private function requestHandled(RequestHandled $event): void
    {
        $status = $event->response->getStatusCode();
        if ($status < 500) {
            return;
        }
        $exception = $event->response->exception ?? null;
        $this->write('error', 'http.server_error', [
            'status' => $status,
            'method' => $event->request->method(),
            'route' => $event->request->route()?->uri(),
            'exception' => $exception === null ? null : $exception::class,
            'at' => $exception === null ? null : Str::after($exception->getFile(), base_path().DIRECTORY_SEPARATOR).':'.$exception->getLine(),
        ]);
    }

    private function jobFailed(JobFailed $event): void
    {
        $name = $event->job->resolveName();
        $notification = str_starts_with($name, 'App\\Notifications\\');
        $this->write($notification ? 'warning' : 'error', $notification ? 'notification.delivery_failed' : 'queue.job_failed', [
            'uuid' => $event->job->uuid(),
            $notification ? 'notification' : 'job' => $name,
            'connection' => $event->connectionName,
            'queue' => $event->job->getQueue(),
            'exception' => $event->exception::class,
        ]);
    }

    private function queryExecuted(QueryExecuted $query): void
    {
        $threshold = (float) config('database.slow_query_ms');
        if ($threshold <= 0 || $query->time < $threshold) {
            return;
        }
        $this->write('warning', 'database.slow_query', [
            'connection' => $query->connectionName,
            'milliseconds' => round($query->time, 1),
            'sql' => Str::limit($query->sql, 2000),
        ]);
    }

    private function write(string $level, string $event, array $context): void
    {
        Log::channel('monitoring')->{$level}($event, $context);
    }
}
