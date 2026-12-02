import Link from "next/link";
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { splitRegistrations, teamMembers } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import {
  getCurrentSplit,
  getRecentResults,
  getSettings,
  getStandings,
  getUpcomingMatches,
} from "@/lib/queries";
import { fmtDate, fmtDateTime, SPLIT_STATUS_LABELS } from "@/lib/format";
import { StandingsTable } from "@/components/StandingsTable";
import { MatchCard } from "@/components/MatchCard";
import { Empty, TeamLogo } from "@/components/ui";

export default async function Home() {
  const [s, split, user] = await Promise.all([getSettings(), getCurrentSplit(), getCurrentUser()]);

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden border-b border-line">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(200,170,110,0.12),transparent_40%,rgba(10,200,185,0.08))]" />
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full border border-gold/10" />
        <div className="pointer-events-none absolute -right-8 -top-8 h-64 w-64 rounded-full border border-gold/15" />
        <div className="container-page relative py-16 sm:py-24">
          {split && (
            <span className="badge-gold mb-5">
              {split.name} · {SPLIT_STATUS_LABELS[split.status]}
            </span>
          )}
          <h1 className="h-display max-w-3xl text-4xl font-bold uppercase leading-tight text-gold-2 sm:text-6xl">
            {s.leagueName}
          </h1>
          <p className="mt-3 max-w-2xl text-lg text-teal">{s.tagline}</p>
          <p className="mt-6 max-w-2xl whitespace-pre-line leading-relaxed text-muted">{s.intro}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {user ? (
              <Link href="/muj-tym" className="btn-primary">
                Můj tým
              </Link>
            ) : (
              <Link href="/prihlaseni" className="btn-discord">
                Přihlásit se přes Discord
              </Link>
            )}
            <Link href="/tymy" className="btn-secondary">
              Prohlédnout týmy
            </Link>
            {s.discordUrl && (
              <a href={s.discordUrl} target="_blank" rel="noreferrer" className="btn-secondary">
                Připojit se na Discord
              </a>
            )}
          </div>
        </div>
      </section>

      {!split && (
        <section className="container-page py-12">
          <Empty>Zatím není vypsaný žádný split. Sleduj náš Discord!</Empty>
        </section>
      )}

      {split?.status === "REGISTRATION" && <RegistrationSection split={split} userId={user?.id} />}
      {split && (split.status === "ONGOING" || split.status === "FINISHED") && <SeasonSection splitId={split.id} />}

      {/* JAK TO FUNGUJE */}
      <section className="container-page py-12">
        <h2 className="section-title mb-6">Jak se zapojit</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["01", "Přihlas se přes Discord", "Vytvoř si profil a přidej své League of Legends účty (Riot ID), aby se ti počítaly statistiky."],
            ["02", "Založ tým", "Vyber jméno, zkratku a nahraj logo. Pozvi spoluhráče – pozvánku přijmou na svém profilu."],
            ["03", "Přihlas tým do splitu", "Kapitán vybere soupisku a přihlásí tým do nadcházejícího splitu. Pak už jen hrát!"],
          ].map(([n, t, d]) => (
            <div key={n} className="card card-pad">
              <div className="h-display text-3xl font-bold text-gold/40">{n}</div>
              <h3 className="mt-2 font-bold text-gold-2">{t}</h3>
              <p className="mt-2 text-sm text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

async function RegistrationSection({
  split,
  userId,
}: {
  split: NonNullable<Awaited<ReturnType<typeof getCurrentSplit>>>;
  userId?: string;
}) {
  const regs = await db.query.splitRegistrations.findMany({
    where: and(eq(splitRegistrations.splitId, split.id), ne(splitRegistrations.status, "REJECTED")),
    with: { team: true },
  });
  const membership = userId
    ? await db.query.teamMembers.findFirst({ where: eq(teamMembers.userId, userId), with: { team: true } })
    : null;
  const myReg = membership ? regs.find((r) => r.teamId === membership.teamId) : null;
  const closed = split.registrationDeadline && new Date() > split.registrationDeadline;

  return (
    <section className="container-page py-12">
      <div className="card overflow-hidden">
        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <span className="badge-teal">Registrace otevřena</span>
            <h2 className="h-display mt-3 text-3xl font-bold uppercase text-gold-2">{split.name}</h2>
            {split.description && <p className="mt-3 whitespace-pre-line text-muted">{split.description}</p>}
            <dl className="mt-6 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="label">Začátek</dt>
                <dd className="font-semibold">{fmtDate(split.startDate)}</dd>
              </div>
              <div>
                <dt className="label">Konec</dt>
                <dd className="font-semibold">{fmtDate(split.endDate)}</dd>
              </div>
              <div>
                <dt className="label">Uzávěrka registrací</dt>
                <dd className="font-semibold text-gold">{split.registrationDeadline ? fmtDateTime(split.registrationDeadline) : "–"}</dd>
              </div>
              <div>
                <dt className="label">Soupiska</dt>
                <dd className="font-semibold">
                  {split.minRoster}–{split.maxRoster} hráčů
                </dd>
              </div>
              <div>
                <dt className="label">Přihlášeno</dt>
                <dd className="font-semibold">{regs.length} týmů</dd>
              </div>
            </dl>
            <div className="mt-6">
              {closed ? (
                <p className="text-muted">Registrace je uzavřena.</p>
              ) : !userId ? (
                <Link href="/prihlaseni" className="btn-discord">
                  Přihlas se a zaregistruj tým
                </Link>
              ) : !membership ? (
                <Link href="/muj-tym" className="btn-primary">
                  Založit tým
                </Link>
              ) : myReg ? (
                <div className="flex items-center gap-3">
                  <span className={myReg.status === "APPROVED" ? "badge-green" : "badge-gold"}>
                    {myReg.status === "APPROVED" ? "Tvůj tým je přihlášen ✓" : "Přihláška čeká na schválení"}
                  </span>
                  <Link href="/muj-tym" className="link text-sm">
                    Spravovat
                  </Link>
                </div>
              ) : membership.role === "CAPTAIN" ? (
                <Link href="/muj-tym#registrace" className="btn-primary">
                  Přihlásit tým {membership.team.tag}
                </Link>
              ) : (
                <p className="text-sm text-muted">Tým může přihlásit jen jeho kapitán.</p>
              )}
            </div>
          </div>
          <div>
            <h3 className="label mb-3">Přihlášené týmy</h3>
            {regs.length === 0 ? (
              <p className="text-sm text-muted">Zatím se nikdo nepřihlásil – buďte první!</p>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {regs.map((r) => (
                  <Link
                    key={r.id}
                    href={`/tymy/${r.teamId}`}
                    className="flex items-center gap-2 rounded-lg border border-line bg-panel-2/60 p-2 hover:border-gold/50"
                  >
                    <TeamLogo team={r.team} size={32} />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{r.team.name}</div>
                      <div className="text-[11px] text-muted">{r.status === "APPROVED" ? "Potvrzeno" : "Čeká"}</div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

async function SeasonSection({ splitId }: { splitId: string }) {
  const [standings, upcoming, recent] = await Promise.all([
    getStandings(splitId),
    getUpcomingMatches(splitId, 6),
    getRecentResults(splitId, 4),
  ]);
  return (
    <section className="container-page grid gap-8 py-12 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="section-title">Tabulky skupin</h2>
          <Link href="/tabulka" className="link text-sm">
            Celá tabulka →
          </Link>
        </div>
        {standings.length === 0 ? (
          <Empty>Skupiny zatím nejsou rozlosované.</Empty>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {standings.map((g) => (
              <StandingsTable key={g.group.id} name={g.group.name} rows={g.rows} compact />
            ))}
          </div>
        )}
      </div>
      <div className="space-y-8">
        <div>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="section-title">Nadcházející zápasy</h2>
            <Link href="/zapasy" className="link text-sm">
              Všechny →
            </Link>
          </div>
          <div className="space-y-3">
            {upcoming.length === 0 ? <Empty>Žádné naplánované zápasy.</Empty> : upcoming.map((m) => <MatchCard key={m.id} m={m} compact />)}
          </div>
        </div>
        {recent.length > 0 && (
          <div>
            <h2 className="section-title mb-4">Poslední výsledky</h2>
            <div className="space-y-3">
              {recent.map((m) => (
                <MatchCard key={m.id} m={m} compact />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
