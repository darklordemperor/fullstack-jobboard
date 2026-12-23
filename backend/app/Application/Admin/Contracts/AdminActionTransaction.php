<?php

namespace App\Application\Admin\Contracts;

use Closure;

interface AdminActionTransaction
{
    /**
     * @template TResult
     *
     * @param  Closure(): TResult  $operation
     * @return TResult
     */
    public function run(Closure $operation): mixed;
}
