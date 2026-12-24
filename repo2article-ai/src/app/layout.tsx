import type { Metadata } from "next";
import {
  Cormorant_Garamond,
  Instrument_Serif,
  Manrope,
  Space_Grotesk,
  IBM_Plex_Mono,
} from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/Sidebar";
import { CelestialProgress } from "@/components/CelestialProgress";
import { DynastyFooter } from "@/components/DynastyFooter";

const heading = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-heading",
  display: "swap",
});

const display = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

const body = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

const navFont = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-nav",
  display: "swap",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Repo2Article AI · Cloud Dynasty",
  description:
    "Beyond Boundaries. Beyond Time. Turn GitHub repositories into evidence-backed technical articles and SEO intelligence.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${heading.variable} ${display.variable} ${body.variable} ${navFont.variable} ${mono.variable}`}
    >
      <body className="cd-bg antialiased">
        <CelestialProgress />
        <div className="flex min-h-screen flex-col lg:flex-row">
          <Sidebar />
          <main className="flex flex-1 flex-col overflow-x-clip">
            <div className="mx-auto w-full max-w-container flex-1 px-6 py-8 lg:px-10 cd-reveal">
              {children}
            </div>
            <DynastyFooter />
          </main>
        </div>
      </body>
    </html>
  );
}
