"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { withBase } from "@/lib/base-path";
import { storeNinaToken, ninaLogin } from "@/lib/api";

// Sign-in for the counter scanner. Nina's own login page always ends on Nina's dashboard: this one
// uses the same Nina account and goes back to the scanner (or the page in `?retour=`).

/** Where to go once signed in: a page of this module only, the scanner by default. */
function returnPath() {
  const wanted = new URLSearchParams(window.location.search).get("retour") ?? "";
  return /^\/[a-z0-9/_-]*$/i.test(wanted) && !wanted.startsWith("//") && !wanted.startsWith("/connexion") ? wanted : "/scanner";
}

export default function ScannerSignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const result = await ninaLogin(email.trim(), password);
    if ("token" in result) {
      storeNinaToken(result.token);
      window.location.replace(withBase(returnPath()));
      return;
    }
    setBusy(false);
    setError(result.error);
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[460px] flex-col bg-cream px-[16px] py-[20px] text-ink">
      <span className="flex h-[48px] w-fit items-center self-center rounded-[18px] bg-bordeaux px-[12px]">
        <Image src={withBase("/sites/ninaapp/nina-logo-light.png")} alt="Nina" width={349} height={132} priority className="h-[32px] w-auto" />
      </span>

      <form onSubmit={submit} className="mt-[28px] rounded-[24px] bg-panel p-[20px]">
        <h1 className="font-heading text-[28px] leading-[32px]">Connexion</h1>
        <p className="mt-[4px] text-[14px] text-ink/60">Avec le compte Nina du commerce, pour ouvrir le scanner.</p>

        <label className="mt-[18px] block text-[13px] font-semibold" htmlFor="email">
          Adresse e-mail
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-[6px] h-[50px] w-full rounded-[14px] bg-cream px-[14px] text-[16px] outline-none focus:ring-2 focus:ring-bordeaux/40"
        />

        <label className="mt-[14px] block text-[13px] font-semibold" htmlFor="password">
          Mot de passe
        </label>
        <div className="relative mt-[6px]">
          <input
            id="password"
            type={shown ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-[50px] w-full rounded-[14px] bg-cream pr-[48px] pl-[14px] text-[16px] outline-none focus:ring-2 focus:ring-bordeaux/40"
          />
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-label={shown ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            className="absolute inset-y-0 right-0 flex w-[48px] items-center justify-center text-ink/60"
          >
            {shown ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        </div>

        {error && <p className="mt-[12px] text-[13.5px] font-semibold text-bordeaux">{error}</p>}

        <button type="submit" disabled={busy} className="mt-[18px] h-[52px] w-full rounded-[16px] bg-bordeaux text-[15px] font-semibold text-cream disabled:opacity-60">
          {busy ? "Connexion…" : "Se connecter"}
        </button>
        <a href="/auth/forgot-password" className="mt-[14px] block text-center text-[13.5px] text-ink/60 underline underline-offset-2">
          Mot de passe oublié ?
        </a>
      </form>
    </main>
  );
}
