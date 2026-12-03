import "./globals.css";
import type { Metadata } from "next";


export const metadata: Metadata = {
  title: "Шахматная Академия",
  manifest: "/manifest.webmanifest",
  icons: {apple: "/pwa/icon-180.png"},
  appleWebApp: {capable:true,title:"Шахматы",statusBarStyle:"black-translucent"},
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
    title: "Шахматная Академия",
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
