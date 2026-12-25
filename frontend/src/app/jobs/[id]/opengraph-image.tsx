import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { sharePictureText } from "@/features/jobs/presentation/sharePictureText";
import { getListing } from "./getListing";

export const dynamic = "force-dynamic";
export const alt = "Job title and company on JobBoard";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const [latin, thai] = await Promise.all(
  ["Latin", "Thai"].map((part) => readFile(join(process.cwd(), `assets/NotoSansThai-Preview-${part}.ttf`))),
);

export default async function JobSharePicture({ params }: { params: Promise<{ id: string }> }) {
  const listing = await getListing((await params).id);
  const title = sharePictureText(listing.title, 90) || "Job opening";
  const company = sharePictureText(listing.company?.name ?? listing.employerName, 60);

  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: 72, background: "#ffffff", borderLeft: "24px solid #047857", color: "#020617" }}>
        <div style={{ display: "flex", fontSize: 36, color: "#047857" }}>JobBoard</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: title.length > 45 ? 60 : 76, lineHeight: 1.35, wordBreak: "break-word" }}>{title}</div>
          <div style={{ display: "flex", marginTop: 20, fontSize: 40, lineHeight: 1.35, color: "#475569", wordBreak: "break-word" }}>{company}</div>
        </div>
        <div style={{ display: "flex", height: 8, width: 160, background: "#047857" }} />
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Preview Latin", data: latin, weight: 700 },
        { name: "Preview Thai", data: thai, weight: 700 },
      ],
      // The title can change and the listing can close, so do not keep the picture for long.
      headers: { "Cache-Control": "public, max-age=3600" },
    },
  );
}
