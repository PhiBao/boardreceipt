import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BoardReceipt",
  description: "The agent that stops a bad HOA invoice before the board pays it.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
