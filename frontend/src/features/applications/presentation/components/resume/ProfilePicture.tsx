import Image from "next/image";

/** The first letter stands in for a missing picture. The name is always written beside it. */
export function ProfilePicture({ url, name, size = 56 }: { url: string | null; name: string; size?: number }) {
  return url
    ? <Image src={url} alt="" width={size} height={size} unoptimized className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    : <span aria-hidden="true" className="grid shrink-0 place-items-center rounded-full bg-emerald-100 text-xl font-bold text-emerald-900" style={{ width: size, height: size }}>{Array.from(name)[0]}</span>;
}
