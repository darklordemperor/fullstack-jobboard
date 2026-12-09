<?php

namespace App\Models;

use App\Domain\JobApplications\Enums\JobOfferStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['offer_key', 'terms', 'status', 'sent_at', 'resolved_at', 'expires_at'])]
class JobOffer extends Model
{
    public $timestamps = false;

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'status' => JobOfferStatus::class,
        ];
    }
}
