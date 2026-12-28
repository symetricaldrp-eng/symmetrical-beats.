
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Symmetrical Shop | Official Beat Store",
  description:
    "Premium beats, music licensing and artist collaborations.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
