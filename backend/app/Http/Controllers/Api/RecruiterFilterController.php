<?php

namespace App\Http\Controllers\Api;

use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Infrastructure\Persistence\Eloquent\RecruiterTools;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class RecruiterFilterController
{
    private const FIELDS = [
        'pool' => ['search' => 'max:100', 'experience' => 'max:100', 'skill' => 'max:80'],
        'invitations' => ['name' => 'max:100', 'listing' => 'max:100', 'date' => 'date_format:Y-m-d', 'status' => 'in:accepted,declined,expired,pending,cancelled'],
        'overdue' => ['stage' => 'in:submitted,reviewing,shortlisted', 'listing' => 'integer|min:1', 'recruiter' => 'integer|min:0'],
    ];

    public function presets(Request $request, RecruiterTools $tools, ?int $preset = null): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $area = $request->validate(['area' => 'required|string|in:'.implode(',', array_keys(self::FIELDS))])['area'];
        $scope = [RecruitingWorkspaceAccess::employerId($request), (int) $request->user()->id, $area];
        if ($preset !== null && $request->isMethod('delete')) {
            abort_unless($tools->deletePreset(...$scope, preset: $preset), 404);
        } elseif ($preset !== null) {
            $renamed = $tools->renamePreset(...$scope, preset: $preset, name: $request->validate(['name' => 'required|string|max:60'])['name']);
            abort_if($renamed === null, 404);
            abort_unless($renamed, 409);
        } elseif ($request->isMethod('post')) {
            $data = $request->validate($this->rules($area));
            abort_unless($tools->createPreset(...$scope, name: $data['name'], filters: $data['filters']), 409);
        }

        return ApiResponse::success(['items' => $tools->presets(...$scope)])->header('Cache-Control', 'private, no-store');
    }

    private function rules(string $area): array
    {
        $fields = self::FIELDS[$area];
        $rules = ['name' => 'required|string|max:60', 'filters' => 'required|array:'.implode(',', array_keys($fields))];
        foreach ($fields as $key => $rule) {
            $rules['filters.'.$key] = 'sometimes|required|string|'.$rule;
        }

        return $rules;
    }
}
