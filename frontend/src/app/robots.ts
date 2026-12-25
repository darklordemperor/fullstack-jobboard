import type { MetadataRoute } from "next";
import { publicJobUrl } from "@/features/jobs/presentation/publicJobUrl";

// Read when requested, because the site address is set on the running server.
export const dynamic = "force-dynamic";

// Asks search engines to skip these pages. Sign-in and permissions protect them.
const privatePaths = [
  "/admin/", "/dashboard/", "/employer/", "/jobseeker/", "/team-invitation",
  "/forgot-password", "/reset-password", "/verify-email", "/api/", "/sanctum/",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: privatePaths },
    sitemap: publicJobUrl("/sitemap.xml"),
  };
}
