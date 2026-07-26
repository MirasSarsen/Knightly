import "./globals.css";
import type { Metadata } from "next";
import { Inter } from "next/font/google";

const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Knightly — Structured Chess Training for Academies",
  description:
    "Knightly helps chess academies manage students, track progress, and analyze games in one professional platform built for serious training.",
  keywords: [
    "chess academy",
    "chess training",
    "student management",
    "game analysis",
    "chess platform",
  ],
  openGraph: {
    title: "Knightly — Structured Chess Training for Academies",
    description:
      "Manage students, track progress, and analyze games in one professional platform.",
    type: "website",
  },
};

export const viewport = {
  themeColor: "#0a0e14",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}
