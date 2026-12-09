"use client";

import Image from "next/image";
import { useState } from "react";
import { JobBoardIcon } from "@/components/ui/JobBoardIcon";

export function JobListingCompanyBadge({ logoUrl }: { logoUrl?: string }) {
  const [failed, setFailed] = useState(false);

  return (
    <div aria-hidden="true" className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-emerald-50 text-emerald-800">
      {logoUrl && !failed ? (
        <Image
          src={logoUrl}
          alt=""
          width={56}
          height={56}
          unoptimized
          className="size-full bg-white object-contain"
          onError={() => setFailed(true)}
        />
      ) : (
        <JobBoardIcon name="building" className="size-8" />
      )}
    </div>
  );
}
