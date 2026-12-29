import type { Metadata } from "next";
import { PersonalAccess } from "@/components/personal-access";
import { AppShell } from "@/components/app-shell";
import "@fontsource-variable/manrope";
import "./globals.css";
import "./shop.css";

export const metadata: Metadata = {
  title: "ТоварСкан — товары с пяти площадок в одном поиске",
  description:
    "Сравнивайте отдельные предложения с Wildberries, Ozon, Яндекс Маркета, Мегамаркета и AliExpress Россия.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem('tovarscan:theme')==='black')document.documentElement.dataset.theme='black'}catch{}`,
          }}
        />
      </head>
      <body>
        <PersonalAccess>
          <AppShell>{children}</AppShell>
        </PersonalAccess>
      </body>
    </html>
  );
}
