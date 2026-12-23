<?php

namespace App\Infrastructure\Monitoring;

use Throwable;

/** Laravel retries deadlocked transactions silently, so record each one here. */
trait ReportsTransactionConflicts
{
    protected function handleTransactionException(Throwable $e, $currentAttempt, $maxAttempts)
    {
        if ($this->transactions <= 1) {
            $this->reportConflict($e, $currentAttempt, $maxAttempts);
        }

        parent::handleTransactionException($e, $currentAttempt, $maxAttempts);
    }

    protected function handleCommitTransactionException(Throwable $e, $currentAttempt, $maxAttempts)
    {
        $this->reportConflict($e, $currentAttempt, $maxAttempts);

        parent::handleCommitTransactionException($e, $currentAttempt, $maxAttempts);
    }

    private function reportConflict(Throwable $e, int $attempt, int $maxAttempts): void
    {
        if ($this->causedByConcurrencyError($e)) {
            app(ProductionMonitor::class)->transactionConflict((string) $this->getName(), $attempt, $maxAttempts);
        }
    }
}
