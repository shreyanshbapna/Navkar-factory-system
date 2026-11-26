import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "../src/components/Providers";

export const metadata: Metadata = {
  title: "Navkar Factory | ERP & Production Intelligence",
  description: "Navkar Factory Management, Storefront and Enterprise Manufacturing & Order Intelligence Platform",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full flex flex-col font-sans bg-[#0A0B0E] text-[#F3F4F6] selection:bg-[#5E6AD2] selection:text-white">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

