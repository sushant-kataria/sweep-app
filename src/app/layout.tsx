import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AuthKitProvider } from "@workos-inc/authkit-nextjs/components";
import { GeistPixelSquare } from "geist/font/pixel";
import { AppShell } from "@/components/app-shell";
import "./globals.css";
import "./markets.css";
import { MarketDock } from "@/components/market-dock";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Sweep — AI for Finance, Data & Real Estate",
  description: "Ask anything about stocks, real estate, financial data, and more. Powered by AI.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${GeistPixelSquare.variable}`}>
      <head>
        <link rel="preconnect" href="https://a.basemaps.cartocdn.com" crossOrigin="" />
        <link rel="preconnect" href="https://b.basemaps.cartocdn.com" crossOrigin="" />
        <link rel="dns-prefetch" href="https://c.basemaps.cartocdn.com" />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased font-sans`}
      >
        <AuthKitProvider>
          <AppShell>{children}</AppShell>
          <MarketDock />
        </AuthKitProvider>
      </body>
    </html>
  );
}
