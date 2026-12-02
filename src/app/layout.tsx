import type { Metadata } from "next";
import "./globals.css";
import { Header } from "@/components/Header";
import { getSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return { title: { default: s.leagueName, template: `%s | ${s.leagueName}` }, description: s.tagline };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  return (
    <html lang="cs">
      <body className="antialiased">
        <Header leagueName={s.leagueName} />
        <main className="pb-16">{children}</main>
        <footer className="border-t border-line py-8 text-center text-xs text-muted">
          <div className="container-page space-y-1">
            <p>
              © {new Date().getFullYear()} {s.leagueName}
              {s.discordUrl && (
                <>
                  {" · "}
                  <a href={s.discordUrl} className="link" target="_blank" rel="noreferrer">
                    Discord
                  </a>
                </>
              )}
              {s.rules && (
                <>
                  {" · "}
                  <a href="/pravidla" className="link">
                    Pravidla
                  </a>
                </>
              )}
            </p>
            <p className="opacity-70">
              Tento web není podporován společností Riot Games a nereflektuje názory Riot Games ani nikoho, kdo se
              oficiálně podílí na produkci či správě League of Legends.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
