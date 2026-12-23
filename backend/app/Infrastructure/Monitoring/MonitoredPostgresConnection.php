<?php

namespace App\Infrastructure\Monitoring;

use Illuminate\Database\PostgresConnection;

final class MonitoredPostgresConnection extends PostgresConnection
{
    use ReportsTransactionConflicts;
}
