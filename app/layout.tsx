import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Páramo Pulse | Performance Lab",
  description:
    "An interactive laboratory for exploring the event loop, tasks, microtasks, and INP.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
