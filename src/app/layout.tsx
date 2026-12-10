import "./globals.css";

import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Bricolage_Grotesque } from "next/font/google";
import type { ReactNode } from "react";

const body = Atkinson_Hyperlegible_Next({
  subsets: ["latin", "latin-ext"],
  variable: "--font-body",
  display: "swap",
});

const display = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MaPact — a study week that keeps your sleep",
  description:
    "See your burnout risk, sleep debt and exam readiness before the week starts. Move the sleep slider, rebalance in one click, export to your calendar.",
};

export const viewport: Viewport = { themeColor: "#ecebf3" };

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body className="min-h-dvh font-sans text-[16px] leading-relaxed antialiased">
        {children}
      </body>
    </html>
  );
}
