import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-be-vietnam-pro",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Nền tảng mua bán, cho thuê bất động sản toàn quốc uy tín - Homers",
  description: "Tìm không gian sống lý tưởng của bạn tại Việt Nam",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} antialiased`}
    >
      <head>
        <style
          dangerouslySetInnerHTML={{
            __html: `@import url('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap') layer(base);`,
          }}
        />
      </head>
      <body className="min-h-screen flex flex-col bg-surface text-ink-primary font-body-md text-body-md pt-safe pb-safe">
        <AppShell>
          {children}
        </AppShell>
      </body>
    </html>
  );
}
