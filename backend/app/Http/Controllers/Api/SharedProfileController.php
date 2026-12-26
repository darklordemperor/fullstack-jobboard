<?php

namespace App\Http\Controllers\Api;

use App\Application\JobApplications\Exceptions\SavedResumeNotFound;
use App\Application\JobApplications\UseCases\ManageSavedResumes;
use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobApplications\Enums\ProfileVisibility;
use App\Domain\JobApplications\Repositories\SharedProfileRepository;
use App\Http\Controllers\Controller;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Http\Resources\ProfilePhoto;
use App\Http\Resources\ResumeHttpFile;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

final class SharedProfileController extends Controller
{
    public function __construct(private readonly SharedProfileRepository $profiles) {}

    public function sharing(Request $request): JsonResponse
    {
        return $this->private($this->profiles->sharing($this->id($request, UserRole::Jobseeker)));
    }

    public function share(Request $request): JsonResponse
    {
        $jobseeker = $this->id($request, UserRole::Jobseeker);
        $values = $request->validate([
            'visibility' => ['required', Rule::enum(ProfileVisibility::class)],
            'resumeId' => ['present', 'nullable', 'integer', 'min:1'],
        ]);
        $resume = $values['resumeId'] === null ? null : (int) $values['resumeId'];
        if (! $this->profiles->share($jobseeker, ProfileVisibility::from($values['visibility']), $resume)) {
            throw ValidationException::withMessages(['resumeId' => 'Choose a resume from your library.']);
        }

        return $this->private($this->profiles->sharing($jobseeker));
    }

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate(['search' => ['nullable', 'string', 'max:100'], 'page' => ['integer', 'min:1', 'max:10000']]);

        return $this->private($this->profiles->page($request->user()->role, $filters['search'] ?? '', (int) ($filters['page'] ?? 1)));
    }

    public function show(Request $request, int $person): JsonResponse
    {
        $profile = $this->profiles->find($this->id($request), $request->user()->role, $person);
        abort_if($profile === null, 404);

        return $this->private($profile);
    }

    public function photo(Request $request, int $person): Response
    {
        return ProfilePhoto::response($request, $this->profiles->photo($this->id($request), $request->user()->role, $person));
    }

    public function sharedResume(Request $request, int $person, ManageSavedResumes $resumes): Response
    {
        $resume = $this->profiles->resumeId($this->id($request), $request->user()->role, $person);
        abort_if($resume === null, 404);
        try {
            return ResumeHttpFile::download($resumes->read($person, $resume));
        } catch (SavedResumeNotFound) {
            abort(404);
        }
    }

    public function openJobs(Request $request, int $person): JsonResponse
    {
        $this->id($request, UserRole::Employer);
        abort_if($this->profiles->find($this->id($request), UserRole::Employer->value, $person) === null, 404);

        return $this->private(['jobs' => $this->profiles->openJobs(RecruitingWorkspaceAccess::employerId($request), $person)]);
    }

    public function contactPerson(Request $request, int $person): JsonResponse
    {
        $this->id($request, UserRole::Employer);
        $values = $request->validate(['listing' => ['required', 'integer', 'min:1'], 'message' => ['required', 'string', 'min:10', 'max:500']]);
        $sent = $this->profiles->contact(RecruitingWorkspaceAccess::employerId($request), $person, (int) $values['listing'], $values['message']);
        abort_if($sent === null, 404);
        if (! $sent) {
            return ApiResponse::error('This person already heard from you about this job, or applied for it.', 409);
        }

        return ApiResponse::success(['id' => $person], 'Message sent.', 201);
    }

    private function id(Request $request, ?UserRole $only = null): int
    {
        abort_if($only !== null && $request->user()->role !== $only->value, 403);

        return (int) $request->user()->getAuthIdentifier();
    }

    /** @param array<string, mixed> $data */
    private function private(array $data): JsonResponse
    {
        return ApiResponse::success($data)->header('Cache-Control', 'private, no-store');
    }
}
