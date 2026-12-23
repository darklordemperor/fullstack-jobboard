import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {exportReport} from "../src/features/employer/presentation/recruitmentReport.ts";

const seen = new Set();
for (const line of readFileSync(process.argv[2],"utf8").split(/\r?\n/)) {
  if (!line.startsWith("ANALYTICS ")) continue;
  const r = JSON.parse(line.slice(10));
  seen.add(r.size+"/"+r.workspace);
  for (const filtered of [false,true]) {
    const count = r.size/(filtered ? 8 : 2);
    const csv = exportReport(filtered ? r.filtered : r.report,undefined,
      filtered ? {listing:String(r.listing),source:"search"} : {});
    if (filtered) assert.ok(csv.includes('"Filter","listing","'+r.listing+'"'));
    for (const [name,n] of Object.entries({Applications:count,Hires:count/5,Offers:2*count/5,
      Interviews:3*count/5,Accepted:count/5})) {
      assert.ok(csv.includes('"Metric","'+name+'","'+n+'"'));
      assert.ok(csv.includes('"Metric","'+name+'","0"'));
    }
    for (const group of ["sources","recruiters"]) {
      const rows = csv.split("\r\n").filter(row=>row.includes(',"'+group+'",'));
      const groups = filtered && group==="sources" ? 1 : 2;
      assert.equal(rows.length, groups);
      const n = count/groups;
      for (const row of rows) assert.ok(row.endsWith('"'+n+'","'+n/5+'","'+3*n/5+'",""'));
    }
  }
  console.log(r.size,r.workspace,r.median,r.p95,r.queries,r.peakMiB,
    r.plans.map(plan=>plan.map(row=>row.table+"/"+row.type+"/"+row.key).join(" ")));
}
assert.deepEqual(seen,new Set(["10000/0","10000/1","100000/0","100000/1"]));
