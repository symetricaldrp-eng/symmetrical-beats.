
import type { Metadata } from "next";
import Script from "next/script";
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
      <head><Script src="https://js.stripe.com/dahlia/stripe.js" strategy="beforeInteractive" /></head>
      <body>{children}</body>
    </html>
  );
}
