import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, JetBrains_Mono, Manrope } from "next/font/google";
import "./globals.css";

/*
 * next/font downloads these at build time and serves them from this site,
 * so the browser never contacts Google. The CSS variables feed the
 * --font-* tokens in globals.css.
 */
const display = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-barlow-condensed",
});

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "Datassentials",
  description:
    "Check a dataset in your browser: profile it and see whether it fits your needs. Nothing is uploaded or stored.",
};

export const viewport: Viewport = {
  colorScheme: "dark light",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { color: "#0b0b0d" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body className="relative isolate min-h-dvh font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
