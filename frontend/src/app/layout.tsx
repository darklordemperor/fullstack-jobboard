import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { JobSearchLanguageProvider } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { readJobSearchLanguageCookie } from "@/infrastructure/localization/readJobSearchLanguageCookie";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Job Board",
  description: "Next.js frontend for a Laravel Sanctum job board API",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const language = await readJobSearchLanguageCookie();
  return (
    <html
      lang={language}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <JobSearchLanguageProvider language={language}>{children}</JobSearchLanguageProvider>
      </body>
    </html>
  );
}
