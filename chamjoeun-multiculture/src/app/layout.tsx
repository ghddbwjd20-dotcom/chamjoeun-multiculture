import type { Metadata } from "next";
import { Header } from "@/components/header";
import { ContactWidgets } from "@/components/contact-widgets";
import { Footer } from "@/components/footer";
import "./globals.css";
import "./member.css";
import "@/components/home-intro.css";
import { query } from "@/lib/db";
import { SitePromotions } from "@/components/site-promotions";
import { contactSettings } from "@/lib/site-settings";
import { getPublishedEditorConfig } from "@/lib/site-editor";
import { SiteEditorRuntime } from "@/components/site-editor-runtime";
import { currentUser } from "@/lib/auth";
import { brandSettings } from "@/lib/brand";
export async function generateMetadata(): Promise<Metadata> {
  const brand = await brandSettings();
  const base = process.env.APP_URL?.startsWith("http")
    ? new URL(process.env.APP_URL)
    : undefined;
  return {
    metadataBase: base,
    title: {
      default: brand.siteTitle,
      template: `%s | ${brand.siteTitle.split("|")[0].trim()}`,
    },
    description: brand.siteDescription,
    robots: { index: false, follow: false },
    ...(brand.favicon ? { icons: { icon: brand.favicon } } : {}),
    openGraph: {
      title: brand.siteTitle,
      description: brand.siteDescription,
      ...(brand.ogImage ? { images: [brand.ogImage] } : {}),
    },
  };
}
export const dynamic = "force-dynamic";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const contact = await contactSettings();
  const [editor, user] = await Promise.all([
    getPublishedEditorConfig(),
    currentUser(),
  ]);
  const promotions = await query(
    "SELECT id,kind,title,body,href,image FROM site_promotions WHERE active=true AND starts_at<=now() AND ends_at>now() ORDER BY starts_at DESC LIMIT 5",
  );
  return (
    <html lang="ko" data-scroll-behavior="smooth">
      <body>
        <a href="#main" className="skip-link">
          본문 바로가기
        </a>
        <Header />
        <SitePromotions
          items={
            promotions as {
              id: string;
              kind: string;
              title: string;
              body: string;
              href: string;
              image: string;
            }[]
          }
        />
        <main id="main">
          {children}
          <SiteEditorRuntime
            published={editor}
            administrator={user?.role === "admin"}
          />
        </main>
        <Footer />
        <ContactWidgets
          kakaoUrl={process.env.KAKAO_CHANNEL_URL ?? ""}
          phone={contact.phone}
          mobile={contact.mobile}
        />
      </body>
    </html>
  );
}
