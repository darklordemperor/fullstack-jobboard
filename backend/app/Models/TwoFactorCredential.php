<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['user_id', 'secret', 'recovery_codes', 'last_used_step', 'confirmed_at'])]
#[Hidden(['secret', 'recovery_codes'])]
class TwoFactorCredential extends Model
{
    protected $primaryKey = 'user_id';

    public $incrementing = false;

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'secret' => 'encrypted',
            'recovery_codes' => 'array',
            'last_used_step' => 'integer',
            'confirmed_at' => 'datetime',
        ];
    }
}
