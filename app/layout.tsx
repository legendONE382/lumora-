import type { Metadata } from "next";
import { Bricolage_Grotesque, DM_Mono, DM_Sans } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
});

const body = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
});

const mono = DM_Mono({
  variable: "--font-dm-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const siteUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Lumora — Ideas into films",
    template: "%s | Lumora",
  },
  description:
    "Lumora is an AI film studio that turns a website, product, or plain idea into a finished vertical video — script, visuals, narration, captions and music.",
  keywords: [
    "AI video generator",
    "text to video",
    "vertical video",
    "AI creative studio",
    "auto subtitles",
    "product ads",
  ],
  authors: [{ name: "Lumora" }],
  openGraph: {
    type: "website",
    siteName: "Lumora",
    title: "Lumora — Ideas into films",
    description:
      "Give Lumora a website, product, or idea and it creates a finished 9:16 film with narration, captions and music.",
    images: ["/demo/example.mp4"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Lumora — Ideas into films",
    description:
      "Give Lumora a website, product, or idea and it creates a finished 9:16 film with narration, captions and music.",
  },
};

export const viewport = {
  themeColor: "#f2efe6",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${display.variable} ${body.variable} ${mono.variable} font-body antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
