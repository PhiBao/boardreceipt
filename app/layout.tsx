import type { Metadata } from "next";
import { newsreader, plexMono, plexSans } from "@/design/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "BoardReceipt",
  description: "The agent that stops a bad HOA invoice before the board pays it.",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${plexSans.variable} ${newsreader.variable} ${plexMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
