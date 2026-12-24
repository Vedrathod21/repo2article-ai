import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/Sidebar";
import { CelestialProgress } from "@/components/CelestialProgress";
import { DynastyFooter } from "@/components/DynastyFooter";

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
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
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
