<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

final class GoalSummary extends Notification
{
    public function __construct(private array $stats, private int $target) {}

    public function via(object $user): array
    {
        return ['database'];
    }

    public function toArray(object $user): array
    {
        $locale = $user->preferredLocale();

        return ['title' => __('Weekly application progress', [], $locale), 'message' => sprintf(__('%s · %d/%d applications, %d interviews, %d offers', [], $locale), $this->stats['week'], $this->stats['applications'], $this->target, $this->stats['interviews'], $this->stats['offers']), 'type' => 'weekly_progress', 'url' => '/jobseeker/applications'];
    }
}
