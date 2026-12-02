// Jednorázově vytvoří 4 testovací týmy s hráči. Spouští se jen při SEED_DEMO=1.
import pg from "pg";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

if (process.env.SEED_DEMO !== "1") process.exit(0);

const TEAMS = [
  { name: "Neon Wolves", tag: "NWV", color: "#c9ec4a", players: ["Lupus", "Howl", "Fang", "Alpha", "Moonlight"] },
  { name: "Void Runners", tag: "VDR", color: "#8b7bff", players: ["Rift", "Nullbyte", "Echo", "Phantom", "Drift"] },
  { name: "Iron Pandas", tag: "IRP", color: "#ff8a3d", players: ["Bamboo", "Tank", "Mochi", "Steel", "Paws"] },
  { name: "Crimson Tide", tag: "CRT", color: "#ff4d6d", players: ["Wave", "Riptide", "Coral", "Surge", "Anchor"] },
];
const POS = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const uploadDir = path.resolve(process.env.UPLOAD_DIR || "./uploads");
await mkdir(path.join(uploadDir, "logos"), { recursive: true });

let n = 0;
for (const [ti, t] of TEAMS.entries()) {
  const exists = await pool.query("select id from teams where tag = $1", [t.tag]);
  if (exists.rowCount) continue;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="28" fill="#121215"/><rect x="6" y="6" width="116" height="116" rx="24" fill="none" stroke="${t.color}" stroke-width="4"/><text x="64" y="78" text-anchor="middle" font-family="monospace" font-weight="700" font-size="40" fill="${t.color}">${t.tag}</text></svg>`;
  const file = `${t.tag}-demo.svg`;
  await writeFile(path.join(uploadDir, "logos", file), svg);
  const teamId = crypto.randomUUID();
  await pool.query("insert into teams (id, name, tag, logo_url, description) values ($1,$2,$3,$4,$5)", [
    teamId, t.name, t.tag, `/api/files/logos/${file}`, "Testovací tým – lze smazat v administraci.",
  ]);
  for (const [pi, nick] of t.players.entries()) {
    const userId = crypto.randomUUID();
    const discordId = String(900000000000000000n + BigInt(ti * 10 + pi));
    await pool.query(
      "insert into users (id, discord_id, username, display_name, main_role) values ($1,$2,$3,$4,$5) on conflict (discord_id) do nothing",
      [userId, discordId, `demo_${nick.toLowerCase()}`, nick, POS[pi]],
    );
    const u = await pool.query("select id from users where discord_id = $1", [discordId]);
    const uid = u.rows[0].id;
    await pool.query(
      "insert into lol_accounts (id, user_id, game_name, tag_line, riot_id_key, server, is_main) values ($1,$2,$3,'DEMO',$4,'EUNE',true) on conflict (riot_id_key) do nothing",
      [crypto.randomUUID(), uid, nick, `${nick.toLowerCase()}#demo`],
    );
    await pool.query(
      "insert into team_members (id, team_id, user_id, role, position) values ($1,$2,$3,$4,$5) on conflict do nothing",
      [crypto.randomUUID(), teamId, uid, pi === 0 ? "CAPTAIN" : "PLAYER", POS[pi]],
    );
  }
  n++;
}
console.log(`Demo data: vytvořeno ${n} týmů`);
await pool.end();
