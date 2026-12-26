<?php

namespace App\Http\Controllers\Api;

use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobApplications\Repositories\CareerProfileRepository;
use App\Domain\JobApplications\ValueObjects\OnlineResume;
use App\Domain\JobListings\ValueObjects\CompanyLogo;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\JobApplications\SaveOnlineResumeRequest;
use App\Http\Resources\ProfilePhoto;
use App\Infrastructure\Storage\CompanyLogoImages;
use App\Support\ApiResponse;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

final class CareerProfileController extends Controller
{
    public function __construct(private readonly CareerProfileRepository $profiles) {}

    /** What an application can include. */
    public function show(Request $request): JsonResponse
    {
        return $this->private($this->profiles->find($this->jobseeker($request))?->toArray());
    }

    public function resume(Request $request): JsonResponse
    {
        return $this->full($this->jobseeker($request));
    }

    public function saveSection(SaveOnlineResumeRequest $request, string $section): JsonResponse
    {
        $fields = $request->fields();

        return $this->change($request, static fn (OnlineResume $resume): OnlineResume => $resume->with($section, $fields['items'] ?? $fields));
    }

    /** The browser chooses the ID, so sending the same new entry twice adds it once. */
    public function saveEntry(SaveOnlineResumeRequest $request, string $section, string $entry): JsonResponse
    {
        $fields = $request->fields();

        return $this->change($request, static fn (OnlineResume $resume): OnlineResume => $resume->withEntry($section, $entry, $fields));
    }

    public function removeEntry(Request $request, string $section, string $entry): JsonResponse
    {
        return $this->change($request, static fn (OnlineResume $resume): OnlineResume => $resume->withoutEntry($section, $entry));
    }

    public function photo(Request $request): Response
    {
        return ProfilePhoto::response($request, $this->profiles->photo($this->jobseeker($request)));
    }

    public function savePhoto(Request $request, CompanyLogoImages $images): JsonResponse
    {
        $jobseeker = $this->jobseeker($request);
        $request->validate(['photo' => ['required', 'image', 'mimetypes:image/png,image/jpeg,image/webp', 'max:2048', 'dimensions:max_width=2048,max_height=2048']]);
        $upload = $request->file('photo');
        $photo = $images->shrink(new CompanyLogo($upload->getContent(), $upload->getMimeType()));
        if ($photo === null) {
            throw ValidationException::withMessages(['photo' => 'This picture could not be read. Choose another PNG, JPEG or WebP file.']);
        }
        $this->profiles->savePhoto($jobseeker, $photo->contents);

        return $this->full($jobseeker);
    }

    public function removePhoto(Request $request): JsonResponse
    {
        $jobseeker = $this->jobseeker($request);
        $this->profiles->savePhoto($jobseeker, null);

        return $this->full($jobseeker);
    }

    /** @param \Closure(OnlineResume): OnlineResume $change */
    private function change(Request $request, \Closure $change): JsonResponse
    {
        $jobseeker = $this->jobseeker($request);
        try {
            $this->profiles->change($jobseeker, $change);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['section' => $exception->getMessage()]);
        }

        return $this->full($jobseeker);
    }

    private function full(int $jobseeker): JsonResponse
    {
        $photo = $this->profiles->photo($jobseeker);

        return $this->private($this->profiles->resume($jobseeker)->toArray() + [
            'photoUrl' => $photo === null ? null : route('online-resume.photo', ['v' => ProfilePhoto::version($photo)], absolute: false),
        ]);
    }

    private function jobseeker(Request $request): int
    {
        abort_unless($request->user()->role === UserRole::Jobseeker->value, 403);

        return (int) $request->user()->getAuthIdentifier();
    }

    /** @param array<string, mixed>|null $data */
    private function private(?array $data): JsonResponse
    {
        return ApiResponse::success($data)->header('Cache-Control', 'private, no-store');
    }
}
