<?php

namespace App\Infrastructure\Transactions;

use App\Application\Admin\Contracts\AdminActionTransaction;
use Closure;
use Illuminate\Support\Facades\DB;

final class LaravelAdminActionTransaction implements AdminActionTransaction
{
    public function run(Closure $operation): mixed
    {
        return DB::transaction($operation);
    }
}
