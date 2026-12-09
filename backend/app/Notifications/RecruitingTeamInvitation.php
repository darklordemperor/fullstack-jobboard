<?php

namespace App\Notifications;

use DateTimeImmutable;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\DB;

final class RecruitingTeamInvitation extends Notification implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly int $membershipId,
        public readonly string $ownerName,
        public readonly string $token,
        public readonly DateTimeImmutable $expiresAt,
    ) {}

    /** @return list<string> */
    public function via(AnonymousNotifiable $notifiable): array
    {
        return ['mail'];
    }

    public function shouldSend(AnonymousNotifiable $notifiable, string $channel): bool
    {
        return DB::table('recruiting_team_members')->where('id', $this->membershipId)
            ->where('invited_email', $notifiable->routeNotificationFor('mail'))
            ->where('status', 'pending')
            ->where('invitation_token_hash', hash('sha256', $this->token))
            ->where('invitation_expires_at', '>', now())
            ->exists();
    }

    public function toMail(AnonymousNotifiable $notifiable): MailMessage
    {
        $url = rtrim(config('app.frontend_url'), '/').'/team-invitation#'.http_build_query(['token' => $this->token]);

        return (new MailMessage)
            ->subject(__('JobBoard recruiting team invitation'))
            ->line(__(':owner invited you to join their recruiting team on JobBoard.', ['owner' => $this->ownerName]))
            ->action(__('Review invitation'), $url)
            ->line(__('Sign in with a verified employer account using this email address.'))
            ->line(__('This link expires on :time.', ['time' => $this->expiresAt->format('Y-m-d H:i T')]));
    }
}
