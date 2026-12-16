<?php

namespace App\Http\Controllers\Api;

use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Support\ApiResponse;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class RecruiterFilterController
{
    private const FIELDS = [
        'pool' => ['search' => 'max:100', 'experience' => 'max:100', 'skill' => 'max:80'],
        'invitations' => ['name' => 'max:100', 'listing' => 'max:100', 'date' => 'date_format:Y-m-d', 'status' => 'in:accepted,declined,expired,pending,cancelled'],
        'overdue' => ['stage' => 'in:submitted,reviewing,shortlisted', 'listing' => 'integer|min:1', 'recruiter' => 'integer|min:0'],
    ];

    public function presets(Request $request, ?int $preset = null): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $area = $request->validate(['area' => 'required|string|in:'.implode(',', array_keys(self::FIELDS))])['area'];
        $scope = ['owner_id' => RecruitingWorkspaceAccess::employerId($request), 'recruiter_id' => $request->user()->id, 'area' => $area];
        $query = DB::table('recruiter_filter_presets')->where($scope);
        if ($preset !== null) {
            $row = (clone $query)->where('id', $preset);
            abort_unless((clone $row)->lockForUpdate()->first(), 404);
            if ($request->isMethod('delete')) {
                $row->delete();
            } else {
                $name = $request->validate(['name' => 'required|string|max:60'])['name'];
                try {
                    DB::transaction(fn () => $row->update(['name' => $name]));
                } catch (UniqueConstraintViolationException) {
                    abort(409);
                }
            }
        } elseif ($request->isMethod('post')) {
            $fields = self::FIELDS[$area];
            $rules = ['name' => 'required|string|max:60', 'filters' => 'required|array:'.implode(',', array_keys($fields))];
            foreach ($fields as $key => $rule) {
                $rules['filters.'.$key] = 'sometimes|required|string|'.$rule;
            }
            $data = $request->validate($rules);
            abort_unless(DB::table('recruiter_filter_presets')->insertOrIgnore($scope + ['name' => $data['name'], 'filters' => json_encode($data['filters'], JSON_THROW_ON_ERROR)]), 409);
        }
        $items = $query->orderBy('name')->get(['id', 'name', 'filters'])->map(fn ($r) => ['id' => $r->id, 'name' => $r->name, 'filters' => json_decode($r->filters, true)]);

        return ApiResponse::success(['items' => $items])->header('Cache-Control', 'private, no-store');
    }
}
