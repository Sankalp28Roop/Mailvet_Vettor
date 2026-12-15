import type { Metadata } from "next";
import {
  Geist,
  Geist_Mono,
  Noto_Nastaliq_Urdu,
  Noto_Sans_Devanagari,
} from "next/font/google";
import { CookieConsentBanner } from "@/components/CookieConsentBanner";
import { KeysGuideModal } from "@/components/KeysGuideModal";
import { LanguageProvider } from "@/components/LanguageProvider";
import { LaunchSplash } from "@/components/LaunchSplash";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const urduFont = Noto_Nastaliq_Urdu({
  variable: "--font-urdu",
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
});

const hindiFont = Noto_Sans_Devanagari({
  variable: "--font-hindi",
  subsets: ["devanagari", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "MailVet — Executive Email Analyst & Career Advisor",
  description:
    "100% local-first AI executive email analyst. Evaluate career, academic, and professional opportunities strictly against your resume.",
  openGraph: {
    title: "MailVet — Executive Email Analyst & Career Advisor",
    description:
      "Zero-server AI career copilot: parse resumes locally, detect scams and career gaps, and tailor ATS-ready applications.",
    images: [{ url: "/logo.png", width: 1024, height: 1024, alt: "MailVet" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "MailVet — Executive Email Analyst & Career Advisor",
    description:
      "100% local-first AI career copilot & executive email analyst.",
    images: ["/logo.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${urduFont.variable} ${hindiFont.variable} dark h-full antialiased`}
    >
      <head>
        <link rel="dns-prefetch" href="https://ai-roadmapper.vercel.app" />
        <link
          rel="preconnect"
          href="https://ai-roadmapper.vercel.app"
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#050505] text-[#FAFAFA] selection:bg-[#E5C158]/25 selection:text-[#FAFAFA]">
        <LanguageProvider>
          <LaunchSplash />
          {children}
          <KeysGuideModal />
          <CookieConsentBanner />
        </LanguageProvider>
      </body>
    </html>
  );
}
