import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "greek"] });
const mono = JetBrains_Mono({ variable: "--font-mono-num", subsets: ["latin", "greek"] });

export const metadata: Metadata = {
  title: "Anasa · Τρέξιμο για όσους ξεκινούν",
  description: "Προσαρμοστικό πρόγραμμα τρεξίματος για αρχάριους και για όσους επιστρέφουν.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="el" className={`${inter.variable} ${mono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background font-sans text-foreground">{children}</body>
    </html>
  );
}
