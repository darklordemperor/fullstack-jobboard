export function readApplicationCampaign(value: string | string[] | null | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const campaign = value.toLowerCase();
  return /^[a-z0-9][a-z0-9_-]{0,64}$/.test(campaign) ? campaign : undefined;
}
