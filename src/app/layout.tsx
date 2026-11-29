import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Datassentials",
  description:
    "Check a dataset in your browser: profile it and see whether it fits your needs. Nothing is uploaded or stored.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
