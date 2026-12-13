<?php

namespace App\Http\Controllers\Api;

use App\Application\JobListings\UseCases\ManageRecruitingTeam;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\JobListings\AcceptRecruitingEmailInvitationRequest;
use App\Http\Requests\Api\JobListings\InviteRecruiterRequest;
use App\Http\Requests\Api\JobListings\SaveRecruitingPermissionsRequest;
use App\Support\ApiResponse;
use Closure;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

final class RecruitingTeamController extends Controller
{
    public function index(Request $request, ManageRecruitingTeam $team): JsonResponse
    {
        $id = $this->actorId($request);

        return ApiResponse::success($team->dashboard($id, $request->user()->email))->header('Cache-Control', 'private, no-store');
    }

    public function activity(Request $request): JsonResponse
    {
        $owner = $this->actorId($request);
        $data = $request->validate([
            'type' => ['sometimes', 'in:listings,applications,team'],
            'from' => ['sometimes', 'date_format:Y-m-d'],
            'to' => ['sometimes', 'date_format:Y-m-d', ...($request->filled('from') ? ['after_or_equal:from'] : [])],
            'page' => ['sometimes', 'integer', 'min:1'],
        ]);
        $activity = DB::table('recruiting_team_activity')->where('owner_id', $owner)
            ->when($data['type'] ?? null, fn ($query, $type) => $query->where('action', 'like', $type.'.%'))
            ->when($data['from'] ?? null, fn ($query, $date) => $query->where('created_at', '>=', Carbon::parse($date, 'Asia/Bangkok')->startOfDay()->utc()))
            ->when($data['to'] ?? null, fn ($query, $date) => $query->where('created_at', '<', Carbon::parse($date, 'Asia/Bangkok')->addDay()->startOfDay()->utc()))
            ->orderByDesc('id')->paginate(20, ['id', 'actor_name', 'action', 'subject_id', 'created_at'], page: $data['page'] ?? 1);

        return ApiResponse::success([
            'items' => $activity->getCollection()->map(static fn (object $row): array => [
                'id' => (int) $row->id, 'actorName' => $row->actor_name, 'action' => $row->action,
                'subjectId' => $row->subject_id === null ? null : (int) $row->subject_id,
                'createdAt' => Carbon::parse($row->created_at, 'UTC')->toISOString(),
            ])->all(),
            'page' => $activity->currentPage(), 'lastPage' => $activity->lastPage(),
        ])->header('Cache-Control', 'private, no-store');
    }

    public function invite(InviteRecruiterRequest $request, ManageRecruitingTeam $team): JsonResponse
    {
        $id = $this->actorId($request);

        return $this->mutate(fn () => $team->invite($id, $request->user()->name, $request->user()->email, $request->validated('email'), $request->permissions()), 'Recruiter invited.', 201);
    }

    public function accept(Request $request, int $membership, ManageRecruitingTeam $team): JsonResponse
    {
        $id = $this->actorId($request);

        return $this->mutate(fn () => $team->accept($membership, $id, $request->user()->name, $request->user()->email), 'Invitation accepted.');
    }

    public function acceptEmailInvitation(AcceptRecruitingEmailInvitationRequest $request, ManageRecruitingTeam $team): JsonResponse
    {
        $id = $this->actorId($request);
        $token = $request->validated('token');

        return $this->mutate(fn () => $team->accept($token, $id, $request->user()->name, $request->user()->email), 'Invitation accepted.');
    }

    public function resend(Request $request, int $membership, ManageRecruitingTeam $team): JsonResponse
    {
        $id = $this->actorId($request);

        return $this->mutate(fn () => $team->resend($id, $request->user()->name, $membership), 'New invitation email queued.');
    }

    public function update(SaveRecruitingPermissionsRequest $request, int $membership, ManageRecruitingTeam $team): JsonResponse
    {
        $id = $this->actorId($request);

        return $this->mutate(fn () => $team->changePermissions($id, $request->user()->name, $membership, $request->permissions()), 'Recruiter permissions updated.');
    }

    public function revoke(Request $request, int $membership, ManageRecruitingTeam $team): JsonResponse
    {
        $id = $this->actorId($request);

        return $this->mutate(fn () => $team->revoke($id, $request->user()->name, $membership), 'Recruiter access revoked.');
    }

    private function actorId(Request $request): int
    {
        if ($request->user()?->role !== 'employer') {
            throw new AccessDeniedHttpException('Only employers can manage recruiting teams.');
        }

        return (int) $request->user()->getAuthIdentifier();
    }

    private function mutate(Closure $callback, string $message, int $status = 200): JsonResponse
    {
        try {
            $callback();
        } catch (DomainException $exception) {
            return ApiResponse::error($exception->getMessage(), 422);
        }

        return ApiResponse::success(message: $message, status: $status);
    }
}
