import type { Metadata } from "next";
import { Geist, Geist_Mono, Nunito } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["700", "800"] });

export const metadata: Metadata = {
  title: "Error Explainer",
  description: "Paste an error, get it fixed. An open A/B test on how AI should help developers, run with Flagsmith.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${nunito.variable}`}>
      <body>
        <div className="flex min-h-screen flex-col">
          <SiteHeader />
          <main className="mx-auto box-border w-full max-w-[1120px] flex-1 px-5 pt-10 pb-16 sm:px-8 sm:pt-12">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
