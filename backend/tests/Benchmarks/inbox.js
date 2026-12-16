import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  vus: 4,
  duration: "20s",
  summaryTrendStats: ["med", "p(95)", "p(99)", "max"],
  thresholds: { checks: ["rate==1"], http_req_failed: ["rate==0"] },
};

export default function () {
  const filtered = (__VU + __ITER) % 2 === 0;
  const page = filtered ? 2 : 1;
  const response = http.get(
    "http://board-j-run:8080/api/v1/employer/talent/invitations" +
      (filtered ? "?status=pending&page=2" : ""),
    { headers: { Authorization: "Bearer " + __ENV.BENCH_TOKEN, Accept: "application/json" } },
  );
  check(response, {
    "authenticated inbox": r => r.status === 200,
    "correct workspace and page": r => r.status === 200 &&
      r.json("data.page") === page && r.json("data.items").length === 20 &&
      r.json("data.counts.pending") === Number(__ENV.BENCH_SIZE),
  });
  sleep(0.25);
}
