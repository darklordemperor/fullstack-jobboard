<?php

namespace App\Models;

use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Domain\JobListings\Enums\EmploymentType;
use App\Domain\JobListings\Enums\JobListingStatus;
use App\Domain\JobListings\ValueObjects\JobListingDeadline;
use Database\Factories\JobListingFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Date;

#[Fillable([
    'employer_id',
    'title',
    'description',
    'location',
    'employment_type',
    'work_mode',
    'category',
    'salary_minimum',
    'salary_maximum',
    'currency',
    'status',
    'published_at',
    'hiring_target',
    'application_deadline',
    'screening_questions',
    'kept_open_at',
    'open_check_sent_at',
])]
class JobListing extends Model
{
    /** @use HasFactory<JobListingFactory> */
    use HasFactory;

    /**
     * @return BelongsTo<User, $this>
     */
    public function employer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'employer_id');
    }

    /**
     * @return HasMany<JobApplication, $this>
     */
    public function applications(): HasMany
    {
        return $this->hasMany(JobApplication::class);
    }

    /**
     * @return HasMany<JobApplication, $this>
     */
    public function hiredApplications(): HasMany
    {
        return $this->applications()->where('status', JobApplicationStatus::Hired->value);
    }

    #[Scope]
    protected function acceptingApplications(Builder $query): void
    {
        $today = JobListingDeadline::today(Date::now('UTC'));
        $query->where('status', JobListingStatus::Published->value)
            ->where(fn (Builder $listing) => $listing->whereNull('application_deadline')
                ->orWhere('application_deadline', '>=', $today))
            ->whereNull('moderation_hidden_at')
            ->whereHas('employer', fn (Builder $employer) => $employer
                ->where('role', UserRole::Employer->value)
                ->whereNull('suspended_at'));
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'employment_type' => EmploymentType::class,
            'status' => JobListingStatus::class,
            'published_at' => 'immutable_datetime',
            'kept_open_at' => 'immutable_datetime',
            'open_check_sent_at' => 'immutable_datetime',
            'salary_minimum' => 'integer',
            'salary_maximum' => 'integer',
            'hiring_target' => 'integer',
            'screening_questions' => 'array',
        ];
    }
}
