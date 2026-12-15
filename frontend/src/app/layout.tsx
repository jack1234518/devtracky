
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DevTrack | Plan. Build. Deliver.",
  description:
    "A focused workspace to plan projects, manage tasks, meet deadlines and track progress.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
