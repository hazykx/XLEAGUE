import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import DiscordProvider from "next-auth/providers/discord";
import CredentialsProvider from "next-auth/providers/credentials";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { redirect } from "next/navigation";

const adminIds = () =>
  (process.env.ADMIN_DISCORD_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

async function upsertUser(p: { discordId: string; username: string; displayName?: string | null; avatar?: string | null }) {
  const isAdmin = adminIds().includes(p.discordId);
  const existing = await db.query.users.findFirst({ where: eq(users.discordId, p.discordId) });
  if (existing) {
    await db
      .update(users)
      .set({
        username: p.username,
        displayName: p.displayName ?? existing.displayName,
        avatar: p.avatar ?? null,
        ...(isAdmin ? { role: "ADMIN" as const } : {}),
      })
      .where(eq(users.id, existing.id));
  } else {
    await db.insert(users).values({
      discordId: p.discordId,
      username: p.username,
      displayName: p.displayName ?? null,
      avatar: p.avatar ?? null,
      role: isAdmin ? "ADMIN" : "USER",
    });
  }
}

const providers: NextAuthOptions["providers"] = [
  DiscordProvider({
    clientId: process.env.DISCORD_CLIENT_ID ?? "",
    clientSecret: process.env.DISCORD_CLIENT_SECRET ?? "",
    authorization: { params: { scope: "identify" } },
    // Discord posílá v návratu parametr `iss`, který openid-client odmítá –
    // výměnu kódu za token proto děláme přímo.
    token: {
      url: "https://discord.com/api/oauth2/token",
      async request({ params, provider, checks }) {
        // ochrana proti CSRF – ověříme state ručně (dělal by to openid-client)
        if (!checks.state || params.state !== checks.state) throw new Error("Neplatný OAuth state.");
        const body = new URLSearchParams({
          grant_type: "authorization_code",
          code: String(params.code ?? ""),
          redirect_uri: provider.callbackUrl,
          client_id: process.env.DISCORD_CLIENT_ID ?? "",
          client_secret: process.env.DISCORD_CLIENT_SECRET ?? "",
        });
        const res = await fetch("https://discord.com/api/oauth2/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body,
        });
        const tokens = await res.json();
        if (!res.ok) throw new Error(`Discord token error: ${JSON.stringify(tokens)}`);
        return { tokens };
      },
    },
    userinfo: {
      url: "https://discord.com/api/users/@me",
      async request({ tokens }) {
        const res = await fetch("https://discord.com/api/users/@me", {
          headers: { Authorization: `Bearer ${tokens.access_token}` },
        });
        if (!res.ok) throw new Error(`Discord profil: ${res.status}`);
        return res.json();
      },
    },
  }),
];

// Testovací přihlášení – jen pro lokální vývoj (DEV_LOGIN=1)
if (process.env.DEV_LOGIN === "1") {
  providers.push(
    CredentialsProvider({
      id: "dev",
      name: "Dev",
      credentials: { discordId: { label: "Discord ID", type: "text" } },
      async authorize(c) {
        const discordId = c?.discordId?.trim();
        if (!discordId) return null;
        await upsertUser({ discordId, username: `dev_${discordId}` });
        return { id: discordId, name: `dev_${discordId}` };
      },
    }),
  );
}

export const authOptions: NextAuthOptions = {
  providers,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  pages: { signIn: "/prihlaseni" },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider === "discord" && profile) {
        const p = profile as { id: string; username: string; global_name?: string | null; avatar?: string | null };
        await upsertUser({ discordId: p.id, username: p.username, displayName: p.global_name, avatar: p.avatar });
      }
      return true;
    },
    async jwt({ token, account, profile, user }) {
      if (account?.provider === "discord" && profile) token.discordId = (profile as { id: string }).id;
      if (account?.provider === "dev" && user) token.discordId = user.id;
      return token;
    },
    async session({ session, token }) {
      (session as { discordId?: string }).discordId = token.discordId as string | undefined;
      return session;
    },
  },
};

export async function getCurrentUser() {
  const session = await getServerSession(authOptions);
  const discordId = (session as { discordId?: string } | null)?.discordId;
  if (!discordId) return null;
  return (await db.query.users.findFirst({ where: eq(users.discordId, discordId) })) ?? null;
}

export async function requireUser() {
  const u = await getCurrentUser();
  if (!u) redirect("/prihlaseni");
  return u;
}

export async function requireAdmin() {
  const u = await getCurrentUser();
  if (!u || u.role !== "ADMIN") redirect("/");
  return u;
}

export async function assertAdmin() {
  const u = await getCurrentUser();
  if (!u || u.role !== "ADMIN") throw new Error("Nemáš oprávnění.");
  return u;
}
