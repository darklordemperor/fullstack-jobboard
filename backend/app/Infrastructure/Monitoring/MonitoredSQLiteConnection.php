<?php

namespace App\Infrastructure\Monitoring;

use Illuminate\Database\SQLiteConnection;

final class MonitoredSQLiteConnection extends SQLiteConnection
{
    use ReportsTransactionConflicts;
}
