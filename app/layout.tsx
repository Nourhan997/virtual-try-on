import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { DEFAULT_LANG, dirOf } from "@/lib/i18n";
import "./globals.css";

const plexArabic = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Fitting Room · غرفة القياس",
  description: "Try a garment on your own photo before you buy.",
};

export const viewport: Viewport = { themeColor: "#f4efe7", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={DEFAULT_LANG} dir={dirOf(DEFAULT_LANG)} className={`${plexArabic.className} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
