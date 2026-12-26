import { readFileSync } from "node:fs";
import { resolve } from "node:path";

interface Schema {
  $ref?: string;
  example?: unknown;
  enum?: unknown[];
  oneOf?: Schema[];
  allOf?: Schema[];
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  type?: string | string[];
  format?: string;
  pattern?: string;
  minimum?: number;
}
interface ResponseSchema {
  $ref?: string;
  content?: { "application/json"?: { schema: Schema } };
}
interface Operation { responses: Record<string, ResponseSchema> }
interface Contract {
  paths: Record<string, Record<string, Operation>>;
  components: { responses: Record<string, ResponseSchema>; schemas: Record<string, Schema> };
}
const contract: Contract = JSON.parse(readFileSync(resolve("../backend/resources/openapi.json"), "utf8"));
const routes = Object.entries(contract.paths).sort(([a], [b]) => Number(a.includes("{")) - Number(b.includes("{")));

export type Sample = "populated" | "empty" | "minimal";
function sample(schema: Schema, key: string, mode: Sample): unknown {
  if (schema.$ref) {
    const name = schema.$ref.split("/").pop()!;
    const referenced = sample(contract.components.schemas[name], key, mode);
    if (name === "JobOffer" && mode === "populated") {
      return { ...referenced as object, expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString() };
    }
    return referenced;
  }
  if (schema.allOf) {
    const { allOf, ...siblings } = schema;
    return Object.assign({}, ...allOf.map(part => sample(part, key, mode)), siblings.properties ? sample(siblings, key, mode) : {});
  }
  if (schema.oneOf) {
    const variant = mode !== "populated" && schema.oneOf.find(part => part.type === "null");
    return sample(variant || schema.oneOf[0], key, mode);
  }
  if (key === "publishedAt" && mode === "minimal") return "2026-10-01T12:00:00Z";
  if (Array.isArray(schema.type) && schema.type.includes("null") && mode !== "populated") return null;
  if (schema.example !== undefined) return schema.example;
  if (schema.enum) return schema.enum[0];
  if (schema.properties) {
    const fields = Object.entries(schema.properties).filter(([name]) => mode !== "minimal" || !schema.required?.length || schema.required.includes(name));
    return Object.fromEntries(fields.map(([name, field]) => [name, sample(field, name, mode)]));
  }
  if (schema.items) return mode === "empty" ? [] : [sample(schema.items, key, mode)];
  const type = Array.isArray(schema.type) ? schema.type[0] : schema.type;
  if (type === "boolean") return mode === "populated";
  if (type === "integer" || type === "number") return Math.max(schema.minimum ?? 0, 1);
  if (type === "null") return null;
  if (schema.format === "date-time" || key.endsWith("At")) return "2026-10-01T12:00:00Z";
  if (schema.format === "date") return "2026-10-01";
  if (schema.format === "uri" || key === "website") return "https://example.test";
  if (schema.pattern === "^[a-f0-9]{32}$") return "a".repeat(32);
  if (key === "timezone") return "Asia/Bangkok";
  return key;
}

export function contractResponse(method: string, url: string, mode: Sample) {
  const path = url.split("?")[0].replace(/^\/api\/v1/, "");
  if (path === "/sanctum/csrf-cookie") {
    // Laravel sends a new token with every answer.
    if (typeof document !== "undefined") document.cookie = `XSRF-TOKEN=${crypto.randomUUID()}`;
    return {};
  }
  const segments = path.split("/");
  const entry = routes.find(([template, methods]) => {
    if (!methods[method]) return false;
    const expected = template.split("/");
    return expected.length === segments.length && expected.every((part, index) =>
      part.startsWith("{") && part.endsWith("}") ? segments[index].length > 0 : part === segments[index],
    );
  });
  if (!entry) throw new Error("Missing test contract for " + method + " " + path);
  const responses = entry[1][method].responses;
  let response = responses[Object.keys(responses).find(code => code.startsWith("2"))!];
  if (response.$ref) response = contract.components.responses[response.$ref.split("/").pop()!];
  const schema = response.content?.["application/json"]?.schema;
  const body = schema ? sample(schema, "data", mode) : {};
  if (entry[0] === "/job-listings/{jobListing}") {
    Object.assign((body as { data: object }).data, { status: "published", publishedAt: "2026-10-01T12:00:00Z" });
  }
  return body;
}
