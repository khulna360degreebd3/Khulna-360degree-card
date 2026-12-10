import "./globals.css";
import { GOOGLE_FONTS_HREF } from "@/lib/banglaFonts";

export const metadata = {
  title: "খুলনা মেইল — নিউজ ফটো কার্ড জেনারেটর",
  description: "Khulna Mail News Photo Card & Quote Card Studio (1080×1296)",
};

export default function RootLayout({ children }) {
  return (
    <html lang="bn">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href={GOOGLE_FONTS_HREF} rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
