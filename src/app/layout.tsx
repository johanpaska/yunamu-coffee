import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

const victoryStriker = localFont({
  src: "./fonts/VictoryStrikerSansDemo.otf",
  variable: "--font-victory",
  weight: "700",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Yunamu Coffee — Lodaya, Bandung",
  description:
    "Specialty coffeehouse & comfort kitchen di Jl. Terong 34, Lodaya, Bandung. Pesan langsung dari meja Anda.",
};

export const viewport: Viewport = {
  themeColor: "#F5F1ED",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} ${victoryStriker.variable}`}
    >
      <body className="min-h-screen bg-ivory text-charcoal font-sans antialiased selection:bg-copper/25 selection:text-navy">
        {children}
      </body>
    </html>
  );
}
