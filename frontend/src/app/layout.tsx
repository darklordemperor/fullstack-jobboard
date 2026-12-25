import { cookies } from "next/headers";
import { ThemeProvider } from "@/infrastructure/localization/ThemePicker";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Noto_Sans_Thai } from "next/font/google";
import { JobSearchLanguageProvider } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { readJobSearchLanguageCookie } from "@/infrastructure/localization/readJobSearchLanguageCookie";
import { OfflineSupport } from "@/components/OfflineSupport";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// Only the recovery codes use it, so pages do not fetch it in advance.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

const notoSansThai = Noto_Sans_Thai({
  variable: "--font-noto-sans-thai",
  subsets: ["thai"],
});

export const metadata: Metadata = {
  title: "Job Board",
  description: "Find jobs, track applications and manage hiring.",
  appleWebApp: { capable: true, title: "Job Board", statusBarStyle: "black" },
};

export const viewport: Viewport = { themeColor: "#020617" };

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const language = await readJobSearchLanguageCookie();
  const saved = (await cookies()).get("board-theme")?.value;
  const theme = saved === "light" || saved === "dark" ? saved : "system";
  return (
    <html
      lang={language}
      data-theme={theme}
      className={`${geistSans.variable} ${geistMono.variable} ${notoSansThai.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <OfflineSupport />
        <JobSearchLanguageProvider language={language}>
          <ThemeProvider initial={theme}>{children}</ThemeProvider>
        </JobSearchLanguageProvider>
      </body>
    </html>
  );
}
