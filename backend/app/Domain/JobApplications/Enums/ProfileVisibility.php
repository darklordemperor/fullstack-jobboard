<?php

namespace App\Domain\JobApplications\Enums;

enum ProfileVisibility: string
{
    case Private = 'private';
    case Employers = 'employers';
    case Everyone = 'everyone';

    /** @return list<self> The settings that let someone with this role open the profile. */
    public static function openTo(string $role): array
    {
        return $role === 'employer' ? [self::Employers, self::Everyone] : [self::Everyone];
    }
}
