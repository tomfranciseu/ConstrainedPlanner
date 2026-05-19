import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ConstrainedPlanner",
  description: "Constraint-based triathlon planning",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="light" data-theme="light">
      <body className="min-h-screen bg-background text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
