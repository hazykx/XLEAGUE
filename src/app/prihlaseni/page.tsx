import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginButtons } from "./LoginButtons";

export const metadata = { title: "Přihlášení" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/profil");
  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-16">
      <div className="card card-pad w-full max-w-md text-center">
        <h1 className="h-display text-2xl font-bold uppercase text-gold-2">Přihlášení</h1>
        <p className="mt-2 text-sm text-muted">
          Do ligy se přihlašuješ svým Discord účtem. Nepotřebuješ žádné heslo – po přihlášení si vytvoříš profil a přidáš své LoL účty.
        </p>
        <LoginButtons dev={process.env.DEV_LOGIN === "1"} />
      </div>
    </div>
  );
}
