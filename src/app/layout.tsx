import type { Metadata, Viewport } from "next";
import { Alexandria, IBM_Plex_Sans_Arabic } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";

const alexandria = Alexandria({
  subsets: ["arabic", "latin"],
  variable: "--font-alexandria",
});
const plex = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex",
});

export const metadata: Metadata = {
  title: { default: "مصاريفي", template: "%s | مصاريفي" },
  description: "تابع مصاريفك اليومية ومحافظك.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef2f3" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1c22" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("theme")?.value;
  return (
    <html
      lang="ar-EG"
      dir="rtl"
      data-theme={theme === "light" || theme === "dark" ? theme : undefined}
      className={`${alexandria.variable} ${plex.variable}`}
    >
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
