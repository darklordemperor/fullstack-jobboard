import http from "k6/http";
import { check, sleep } from "k6";
import { Trend } from "k6/metrics";

const settings = JSON.parse(__ENV.SITE);
const pages = JSON.parse(open("./site.json"));
const timings = pages.map((_, index) => new Trend(`page_${index}`, true));

export const options = {
  vus: 4,
  duration: "30s",
  summaryTrendStats: ["count", "med", "p(95)", "p(99)"],
  thresholds: { checks: ["rate==1"], http_req_failed: ["rate==0"] },
};

export default function () {
  pages.forEach((page, index) => {
    const path = page.path.replace(/\{(\w+)\}/g, (_, key) => settings[key]);
    const headers = { Accept: "application/json", "Accept-Encoding": "gzip" };
    if (page.as) headers.Authorization = `Bearer ${settings[page.as]}`;
    const response = http.get(`http://benchmark${path}`, { headers, tags: { name: page.name } });
    check(response, { "answered with content": (r) => r.status === 200 && r.body.length > 0 });
    timings[index].add(response.timings.duration);
    sleep(0.05);
  });
}

export function handleSummary(data) {
  const ms = (value) => value.toFixed(1);
  const rows = pages.map((page, index) => {
    const v = data.metrics[`page_${index}`].values;
    return `| ${page.name} | ${v.count} | ${ms(v.med)} | ${ms(v["p(95)"])} | ${ms(v["p(99)"])} |`;
  });
  const failed = data.metrics.http_req_failed.values.passes;
  return {
    stdout: ["| Request | Count | P50 ms | P95 ms | P99 ms |", "| --- | ---: | ---: | ---: | ---: |", ...rows, "", `Failed requests: ${failed}`, ""].join("\n"),
  };
}
