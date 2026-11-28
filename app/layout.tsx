import type { Metadata } from "next";
import { newsreader, plexMono, plexSans } from "@/design/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "BoardReceipt",
  description: "The agent that stops a bad HOA invoice before the board pays it.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48", type: "image/x-icon" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${plexSans.variable} ${newsreader.variable} ${plexMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
