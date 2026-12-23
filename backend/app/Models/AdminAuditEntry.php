<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable([
    'actor_user_id',
    'target_user_id',
    'actor_name',
    'actor_email',
    'target_name',
    'target_email',
    'action',
    'previous_value',
    'new_value',
    'created_at',
])]
class AdminAuditEntry extends Model
{
    public $timestamps = false;

    protected function casts(): array
    {
        return [
            'created_at' => 'immutable_datetime',
        ];
    }
}
