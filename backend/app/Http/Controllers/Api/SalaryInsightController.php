<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Infrastructure\Persistence\Eloquent\SalaryInsights;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class SalaryInsightController extends Controller
{
    public function __invoke(Request $request, SalaryInsights $insights): JsonResponse
    {
        $category = $request->validate(['category' => ['sometimes', 'nullable', 'string', 'max:100']])['category'] ?? null;

        return ApiResponse::success([
            'months' => SalaryInsights::MONTHS,
            'minimumJobs' => SalaryInsights::MINIMUM_JOBS,
            'minimumCompanies' => SalaryInsights::MINIMUM_COMPANIES,
            ...$insights->read($category),
        ]);
    }
}
