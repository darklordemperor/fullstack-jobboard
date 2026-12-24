<?php

namespace App\Application\Auth\UseCases;

use App\Application\Auth\Contracts\AuthSession;
use App\Application\Auth\Contracts\PasswordHasher;
use App\Application\Auth\Contracts\TwoFactorVerifier;
use App\Application\Auth\DTOs\LoginData;
use App\Application\Auth\Exceptions\AccountSuspended;
use App\Application\Auth\Exceptions\InvalidCredentials;
use App\Application\Auth\Exceptions\TwoFactorCodeRejected;
use App\Domain\Auth\Entities\User;
use App\Domain\Auth\Repositories\UserRepository;
use App\Domain\Auth\ValueObjects\Email;

final readonly class LoginUser
{
    public function __construct(
        private UserRepository $users,
        private PasswordHasher $passwordHasher,
        private AuthSession $authSession,
        private TwoFactorVerifier $twoFactor,
    ) {}

    public function execute(LoginData $data): User
    {
        $user = $this->users->findByEmail(new Email($data->email));

        if ($user === null || ! $this->passwordHasher->verify($data->password, $user->passwordHash)) {
            throw new InvalidCredentials;
        }

        if ($user->isSuspended()) {
            throw new AccountSuspended;
        }

        if ($this->twoFactor->isEnabled($user->id)) {
            if ($data->twoFactorCode === null) {
                throw TwoFactorCodeRejected::missing();
            }
            if (! $this->twoFactor->verify($user->id, $data->twoFactorCode)) {
                throw TwoFactorCodeRejected::invalid();
            }
        }

        $this->authSession->login($user->id);

        return $user;
    }
}
