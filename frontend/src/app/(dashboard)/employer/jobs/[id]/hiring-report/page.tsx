"use client";

import { useParams } from "next/navigation";
import { HiringReport } from "@/features/applications/presentation/components/HiringReport";

export default function HiringReportPage() {
  const { id } = useParams<{ id: string }>();
  return <HiringReport key={id} listingId={Number(id)} />;
}
