import "./globals.css";
import type { Metadata } from "next";


export const metadata: Metadata = {
  title: "Knightly — Шахматная академия",
  description:
    "Шахматная академия: ученики, расписание, турниры и тренировочные партии.",
  keywords: [
    "chess academy",
    "chess training",
    "student management",
    "game analysis",
    "chess platform",
  ],
  openGraph: {
    title: "Knightly — Шахматная академия",
    description:
      "Управляйте академией, тренируйтесь и разбирайте шахматные позиции.",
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
      lang="ru"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}
