// Weighs what a first visit to each page downloads, as compressed bytes.
//
//   npm run build && npm run weigh                 prints a table
//   npm run build && npm run weigh -- --check      also fails when a page passes its limit
//
// The built site runs against a small stand-in API, so no other service is needed.
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import http from "node:http";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const limits = JSON.parse(await readFile(new URL("page-weight-limits.json", import.meta.url), "utf8"));
const routes = JSON.parse(await readFile(new URL("../.next/routes-manifest.json", import.meta.url), "utf8"));
const rewrites = Array.isArray(routes.rewrites) ? routes.rewrites : Object.values(routes.rewrites).flat();
// The API address is fixed when the site is built.
const api = new URL(rewrites.find((rule) => rule.source.startsWith("/api")).destination.replace(":path*", ""));
const sitePort = Number(process.env.WEIGH_PORT ?? 3055);

const job = (id) => ({
  id, title: `Laravel Developer ${id}`, employerName: `Company ${id}`, location: "Bangkok", employmentType: "full_time", category: "IT",
  salary: { minimum: 30000, maximum: 60000, currency: "THB" }, publishedAt: "2026-12-20T00:00:00.000000Z",
});
const pagination = { currentPage: 1, perPage: 12, lastPage: 1, total: 12 };
const jobs = Array.from({ length: 12 }, (_, index) => job(index + 1));
const responses = [
  [/\/salary-insights/, { categories: ["IT"], groups: [{ category: "IT", location: null, jobs: 12, low: 25000, median: 32000, high: 45000 }] }],
  [/\/similar/, { items: jobs.slice(0, 4) }],
  [/\/companies\/\d+/, { profile: { id: 1, name: "Company 1", description: "A company.", website: null, logoUrl: null }, jobs, pagination }],
  [/\/job-listings\/\d+/, { ...job(1), description: "Build services.", status: "published", screeningQuestions: [] }],
  [/\/job-listings/, { items: jobs, pagination, facets: { locations: ["Bangkok"], employmentTypes: ["full_time"], categories: ["IT"] } }],
];

function get(path, language) {
  const cookie = `job_board_session=weigh; jobboard-language=${language}`;
  return new Promise((resolve, reject) => {
    http.get({ host: "127.0.0.1", port: sitePort, path, headers: { "accept-encoding": "gzip", cookie } }, (response) => {
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.on("end", () => resolve({ status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks) }));
    }).on("error", reject);
  });
}

async function text(path, language) {
  const cookie = `job_board_session=weigh; jobboard-language=${language}`;
  const response = await fetch(`http://127.0.0.1:${sitePort}${path}`, { headers: { cookie }, redirect: "manual" });
  return response.text();
}

async function weigh(path, language) {
  const page = await get(path, language);
  if (page.status !== 200) throw new Error(`${path} answered ${page.status}`);
  const found = [...`${await text(path, language)} ${page.headers.link ?? ""}`.matchAll(/\/_next\/static\/[\w./~%-]+\.(?:js|css|woff2)/g)];
  const weight = { page: page.body.length, scripts: 0, styles: 0, fonts: 0 };
  for (const file of new Set(found.map((match) => match[0]))) {
    const kind = file.endsWith(".js") ? "scripts" : file.endsWith(".css") ? "styles" : "fonts";
    const asset = await get(file, language);
    if (asset.status !== 200) throw new Error(`${file} answered ${asset.status}`);
    weight[kind] += asset.body.length;
  }
  return { ...weight, total: weight.page + weight.scripts + weight.styles + weight.fonts };
}

const stub = http.createServer((request, response) => {
  const data = responses.find(([pattern]) => pattern.test(request.url))?.[1] ?? {};
  response.writeHead(200, { "content-type": "application/json" });
  response.end(JSON.stringify({ success: true, message: "OK", data }));
});
await new Promise((resolve, reject) => stub.once("error", reject).listen(Number(api.port || 80), resolve));
const site = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(sitePort)], { cwd: root, stdio: "ignore" });

try {
  for (let attempt = 0; ; attempt++) {
    try {
      await get("/login", "en");
      break;
    } catch (error) {
      if (attempt === 60 || site.exitCode !== null) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  const kb = (bytes) => (bytes / 1000).toFixed(1);
  const heavy = [];
  console.log("| Page | Language | Page KB | Scripts KB | Styles KB | Fonts KB | Total KB | Limit KB |");
  console.log("| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const [path, byLanguage] of Object.entries(limits)) {
    for (const [language, limit] of Object.entries(byLanguage)) {
      const weight = await weigh(path, language);
      console.log(`| ${path} | ${language} | ${[weight.page, weight.scripts, weight.styles, weight.fonts, weight.total].map(kb).join(" | ")} | ${limit} |`);
      if (weight.total > limit * 1000) heavy.push(`${path} in ${language} is ${kb(weight.total)} KB, over its limit of ${limit} KB.`);
    }
  }
  if (process.argv.includes("--check") && heavy.length > 0) {
    console.error(`\n${heavy.join("\n")}\nMake the page smaller, or raise its limit in scripts/page-weight-limits.json and say why in the pull request.`);
    process.exitCode = 1;
  }
} finally {
  site.kill();
  stub.close();
  stub.closeAllConnections();
}
