import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TurnoPro IA",
  description: "Recepcionista IA para consultorios",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
