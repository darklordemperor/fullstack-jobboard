<?php

namespace App\Infrastructure\Monitoring;

use Illuminate\Database\MySqlConnection;

final class MonitoredMySqlConnection extends MySqlConnection
{
    use ReportsTransactionConflicts;
}
