import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Acme Cloud",
  description: "Static landing page for a fictional cloud platform.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
