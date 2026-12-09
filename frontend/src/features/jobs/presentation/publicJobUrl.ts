export function publicJobUrl(path: string): string {
  const origin = process.env.JOB_BOARD_SITE_URL || "http://localhost:3000";
  return new URL(path, origin).href;
}
