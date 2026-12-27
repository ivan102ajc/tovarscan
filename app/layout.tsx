import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import "@fontsource-variable/manrope";
import "./globals.css";

export const metadata: Metadata = {
  title: "ТоварСкан — товары с пяти площадок в одном поиске",
  description:
    "Сравнивайте отдельные предложения с Wildberries, Ozon, Яндекс Маркета, Мегамаркета и AliExpress Россия.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
