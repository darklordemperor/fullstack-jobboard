<?php

namespace App\Http\Controllers\Api;

use App\Application\JobListings\DTOs\JobListingData;
use App\Application\JobListings\UseCases\ImportJobListings;
use App\Domain\JobListings\Enums\EmploymentType;
use App\Domain\JobListings\Repositories\JobListingRepository;
use App\Http\Controllers\Controller;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Http\Requests\Api\JobListings\StoreJobListingRequest;
use App\Support\ApiResponse;
use App\Support\JobListingCsv;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

final class JobListingImportController extends Controller
{
    /** Without "save" this only checks the file and changes nothing. */
    public function __invoke(Request $request, ImportJobListings $import, JobListingRepository $listings): JsonResponse
    {
        abort_unless($request->user()?->role === 'employer', 403);
        $request->validate(['file' => ['required', 'file', 'max:2048', 'extensions:csv,txt'], 'save' => ['sometimes', 'boolean']]);
        try {
            $rows = JobListingCsv::read($request->file('file')->getContent());
        } catch (InvalidArgumentException $exception) {
            throw ValidationException::withMessages(['file' => $exception->getMessage()]);
        }

        $employer = RecruitingWorkspaceAccess::employerId($request);
        $known = $listings->openTitles($employer);
        $checked = [];
        $jobs = [];
        foreach ($rows as $number => $row) {
            // A form request sees empty fields as null too, so both ways to add a job follow the same rules.
            $validator = Validator::make($row, new StoreJobListingRequest()->rules());
            $errors = array_values(array_unique($validator->errors()->keys()));
            $key = mb_strtolower($row['title'].'|'.$row['location']);
            $checked[] = ['row' => $number, 'errors' => $errors, 'duplicate' => in_array($key, $known, true)] + array_diff_key($row, ['description' => true]);
            $known[] = $key;
            if ($errors === []) {
                $jobs[] = self::job($row);
            }
        }

        $save = $request->boolean('save');
        if ($save && count($jobs) !== count($rows)) {
            throw ValidationException::withMessages(['file' => 'Correct every row before saving.']);
        }

        return ApiResponse::success([
            'rows' => $checked,
            'saved' => $save ? $import->execute($employer, $jobs) : 0,
        ], status: $save ? 201 : 200);
    }

    /** @param  array<string, string|null>  $row */
    private static function job(array $row): JobListingData
    {
        $type = EmploymentType::from($row['employmentType']);

        return new JobListingData(
            title: $row['title'],
            description: $row['description'],
            location: $row['location'],
            employmentType: $type,
            category: $row['category'],
            salaryMinimum: (int) $row['salaryMinimum'],
            salaryMaximum: (int) $row['salaryMaximum'],
            hiringTarget: $row['hiringTarget'] === null ? null : (int) $row['hiringTarget'],
            applicationDeadline: $row['applicationDeadline'],
            workMode: $type === EmploymentType::Remote ? 'remote' : $row['workMode'],
        );
    }
}
