<?php

namespace App\Http\Resources;

use App\Domain\Auth\Entities\User;
use App\Infrastructure\Auth\TwoFactorAuthentication;
use DateTimeZone;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        /** @var User $user */
        $user = $this->resource;

        return [
            'id' => $user->id,
            'name' => $user->name->value,
            'email' => $user->email->value,
            'role' => $user->role->value,
            'emailVerified' => $user->emailVerifiedAt !== null,
            'twoFactorSetupRequired' => app(TwoFactorAuthentication::class)->mustSetUp($user->id, $user->role->value),
            ...($user->locale === null ? [] : ['locale' => $user->locale]),
            'createdAt' => $user->createdAt
                ->setTimezone(new DateTimeZone('UTC'))
                ->format('Y-m-d\TH:i:s.u\Z'),
        ];
    }
}
