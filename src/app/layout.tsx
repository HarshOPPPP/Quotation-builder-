import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});
export const metadata: Metadata = {
  title: "Quotation Builder",
  description:
    "This is my custom Next.js project with Tailwind CSS and shadcn/ui.",
  keywords: [
    "Next.js",
    "TypeScript",
    "Tailwind CSS",
    "shadcn/ui",
    "Quotation Builder",
    "Excel Export",
  ],
  authors: [{ name: "Harsh Surve" }],
  openGraph: {
    title: "AIP Excel Quotation Builder",
    description: "AI-powered quotation builder with modern React stack",
    url: "https://quotation.com",
    siteName: "Quotation Builder",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Quotation Builder",
    description: "AI-powered quotation builder with modern React stack",
    creator: "@HarshSurve", 
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
