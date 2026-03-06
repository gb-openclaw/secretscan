import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import "./globals.css";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SecretScan — Find Exposed API Keys in GitHub Repos",
  description:
    "Scan any GitHub user or org for accidentally exposed API keys, tokens, and passwords. Free for public repos. Built for vibe coders who ship fast.",
  openGraph: {
    title: "SecretScan — Find Exposed API Keys in GitHub Repos",
    description: "Vibe coding? Make sure you haven't left your secrets public.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistMono.variable} font-mono antialiased`}>
        {children}
      </body>
    </html>
  );
}
