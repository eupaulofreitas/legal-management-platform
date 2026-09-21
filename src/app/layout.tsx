import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Legal Management Platform",
  description: "Plataforma de gestão jurídica desenvolvida com arquitetura Google-first.",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
