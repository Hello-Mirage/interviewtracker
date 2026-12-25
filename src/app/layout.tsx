import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Svara Interview — Live AI Voice Interview Studio",
  description:
    "Create tailored, realistic voice interviews powered by Sarvam 105B, Dictate speech cleanup, and Bulbul text-to-speech across 11 Indian languages and English.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0B0D12] font-sans text-zinc-100 antialiased selection:bg-amber-500/30 selection:text-amber-100">
        {children}
      </body>
    </html>
  );
}
