# Batch P · Page size and speed

Measured on 26 December 2026 on one Windows PC with Docker. "Before" is `main` after pull request 14.

## Summary

- Job search answers in 39 ms instead of 101 ms, and in 77 ms instead of 151 ms with a keyword.
- A first visit in English downloads 11–16% less, and one in Thai 4–6% less.
- A 512-pixel test logo is sent as 3 KB instead of 527 KB, and only once until it changes.
- The other requests take about as long as before. Their differences are within the variation between runs.

## What a first visit downloads

Compressed kilobytes of the page, scripts, styles and fonts. Pictures are not included. Run `npm run build` and `npm run weigh` in `frontend/` to repeat it.

| Page | English before | English after | Change | Thai before | Thai after | Change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `/login` | 384 | 331 | -14% | 385 | 365 | -5% |
| `/jobs` | 349 | 296 | -15% | 349 | 329 | -6% |
| `/jobs/1` | 338 | 285 | -16% | 338 | 318 | -6% |
| `/jobs/companies/1` | 342 | 288 | -16% | 342 | 322 | -6% |
| `/jobseeker/browse` | 371 | 318 | -14% | 372 | 351 | -5% |
| `/employer/jobs` | 356 | 302 | -15% | 356 | 336 | -6% |
| `/employer/analytics` | 355 | 302 | -15% | 355 | 336 | -5% |
| `/admin/dashboard` | 489 | 435 | -11% | 489 | 468 | -4% |

English pages lost the Thai texts (about 33 KB), and all pages lost a font for code (23 KB) that was loaded in advance. The new admin activity page is 302 KB in English and 335 KB in Thai.

CI fails when a page passes its limit in `frontend/scripts/page-weight-limits.json`, about 5% above these sizes.

## What the API sends

Bytes per answer. "After" is compressed, except for the logo, which is a compressed picture already.

| Request | Before | After |
| --- | ---: | ---: |
| Job search | 3,927 | 995 |
| Job search with a keyword | 3,971 | 891 |
| Job page | 2,103 | 389 |
| Company page | 3,861 | 539 |
| Company logo | 527,405 | 3,374 |
| Admin dashboard | 2,550 | 785 |
| Employer job list | 4,000 | 596 |
| Employer analytics | 3,038 | 577 |
| Jobseeker recommendations | 1,753 | 538 |

Next.js already compressed these answers for browsers. The gain is between the API and Next.js, and for programs that use the API directly.

## How long the API takes

Milliseconds, from nginx in front of the API, with 10,000 jobs and 10,000 applications in MySQL and four users at once. Old and new code took turns, twice each for 30 seconds, and the table shows the mean of both runs. No request failed.

| Request | P50 before | P50 after | P95 before | P95 after |
| --- | ---: | ---: | ---: | ---: |
| Job search | 101 | 39 | 137 | 56 |
| Job search with a keyword | 151 | 77 | 194 | 101 |
| Job page | 12 | 11 | 19 | 16 |
| Company page | 14 | 13 | 20 | 21 |
| Company logo | 11 | 9 | 16 | 13 |
| Admin dashboard | 82 | 78 | 116 | 119 |
| Employer job list | 17 | 16 | 23 | 27 |
| Employer analytics | 40 | 37 | 55 | 56 |
| Jobseeker recommendations | 18 | 17 | 25 | 25 |

The new admin activity report over 30 days took 46 ms (P50) and 72 ms (P95) in one extra run. The test data has no messages or stage changes, so its first replies were cheaper to count than on a busy site.

Most of the time of a job search went into rebuilding the lists of locations and categories for the filters. They are now kept for up to a minute.

Run `bash scripts/measure-latency.sh` to repeat it. Only compare runs from the same idle computer.

## Pictures

| Picture | Before | After |
| --- | ---: | ---: |
| Three README screenshots | 371 KB | 154 KB |
| Four app icons | 28 KB | 14 KB |
| Test logo, 512 × 512 pixels | 527 KB | 3 KB |

The test logo is a colour gradient with noise. It compresses badly as PNG and well as WebP, so real logos gain less.
