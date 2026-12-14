<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

final class TalentInvitation extends Notification
{
    public function __construct(private int $listing, private string $title) {}

    public function via(object $user): array
    {
        return ['database'];
    }

    public function toArray(object $user): array
    {
        $locale = $user->preferredLocale();

        return ['title' => __('Invitation to apply', [], $locale), 'message' => $this->title, 'type' => 'talent_invitation', 'url' => '/jobseeker/browse/'.$this->listing];
    }
}
