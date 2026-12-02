# XLEAGUE – web pro League of Legends ligu

Next.js 15 + PostgreSQL (Drizzle ORM) + přihlášení přes Discord.

## Co web umí

- **Přihlášení přes Discord**, profil hráče, správa LoL účtů (Riot ID)
- **Týmy** – založení (název, 3písmenná zkratka, logo), pozvánky, role, předání kapitánství, rozpuštění
- **Splity** (3 ročně) – registrace týmů se soupiskou, schvalování adminem, archiv všech splitů (data zůstávají)
- **Úvodní stránka** se mění podle stavu splitu: *Registrace* → přihlašování týmů, *Probíhá/Ukončen* → tabulky skupin a zápasy
- **Tabulka, Zápasy, Statistiky** (hráči, týmy, championi), profil hráče s match history
- **Import zápasů z .rofl** – statistiky všech hráčů, scoreboard, automatické skóre série, automatické určení stran
- **Administrace** – splity, skupiny, generátor rozpisu (každý s každým), zápasy, výsledky, kontumace, týmy, hráči, admin práva, texty webu

## Lokální spuštění

```bash
cp .env.example .env    # vyplň hodnoty
npm install
npm run db:migrate
npm run dev
```

## Nastavení Discord přihlášení

1. https://discord.com/developers/applications → **New Application**
2. **OAuth2** → zkopíruj *Client ID* a *Client Secret* do `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET`
3. **OAuth2 → Redirects** přidej: `https://TVOJE-DOMENA/api/auth/callback/discord`
4. Svoje Discord ID (Discord → Nastavení → Pokročilé → Režim vývojáře, pak pravý klik na sebe → Kopírovat ID) dej do `ADMIN_DISCORD_IDS`

## Změny databáze

Schéma je v `src/db/schema.ts`. Po úpravě spusť `npm run db:generate` – vznikne SQL migrace ve složce `drizzle/`, která se na serveru aplikuje automaticky při startu.

## Jak funguje import .rofl

Replay obsahuje na konci hry kompletní tabulku statistik (JSON). Parser (`src/lib/rofl.ts`) zvládá starý i nový formát (ROFL2).
Hráči se párují podle Riot ID z profilů; nespárované hráče jde v administraci přiřadit ručně a jejich Riot ID se uloží pro příště.
Strana (modrá/červená) se určí automaticky podle spárovaných hráčů, případně ji admin zvolí ručně nebo prohodí.
