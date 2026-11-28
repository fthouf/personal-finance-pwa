import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { FinanceProvider } from "@/store/finance-context";
import { AppShell } from "@/components/app-shell";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Kasa — Personal Finance Ledger",
  description:
    "Mobile-first personal finance PWA for liquid cashflow, credit card installments, ongoing loans, and net liquid worth.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Kasa",
  },
};

export const viewport: Viewport = {
  themeColor: "#102B24",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`}>
      <body className="font-sans text-[14px] leading-relaxed text-[var(--ink)] bg-[var(--canvas)]">
        <FinanceProvider>
          <AppShell>{children}</AppShell>
        </FinanceProvider>
      </body>
    </html>
  );
}
