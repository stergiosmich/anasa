"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    const res = mode === "signup"
      ? await authClient.signUp.email({ email, password, name: String(f.get("name")) })
      : await authClient.signIn.email({ email, password });
    setPending(false);
    if (res.error) {
      setError(errorText(res.error, mode));
      return;
    }
    router.push(mode === "signup" ? "/onboarding" : "/today");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {mode === "signup" && <Field name="name" label="Όνομα" autoComplete="given-name" />}
      <Field name="email" label="Email" type="email" autoComplete="email" />
      <Field name="password" label="Κωδικός" type="password" minLength={8}
        autoComplete={mode === "signup" ? "new-password" : "current-password"} />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <button disabled={pending} className="rounded-full bg-primary px-5 py-3 font-medium text-primary-foreground disabled:opacity-50">
        {mode === "signup" ? "Δημιουργία λογαριασμού" : "Σύνδεση"}
      </button>
      <p className="text-center text-sm text-muted-foreground">
        {mode === "signup" ? <>Έχεις ήδη λογαριασμό; <Link className="underline" href="/login">Σύνδεση</Link></>
          : <>Πρώτη φορά; <Link className="underline" href="/signup">Ξεκίνα εδώ</Link></>}
      </p>
    </form>
  );
}

function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <input required {...props} className="rounded-xl border border-border px-4 py-3 text-base outline-none focus:border-primary" />
    </label>
  );
}

function errorText(error: { code?: string; message?: string; status?: number }, mode: "login" | "signup"): string {
  switch (error.code) {
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "Υπάρχει ήδη λογαριασμός με αυτό το email. Δοκίμασε σύνδεση.";
    case "INVALID_EMAIL_OR_PASSWORD":
      return "Λάθος email ή κωδικός.";
    case "PASSWORD_TOO_SHORT":
      return "Ο κωδικός θέλει τουλάχιστον 8 χαρακτήρες.";
  }
  // Unexpected: show the real reason so it can be fixed.
  const detail = [error.status, error.code ?? error.message].filter(Boolean).join(" ");
  return `${mode === "signup" ? "Δεν έγινε η εγγραφή" : "Δεν έγινε η σύνδεση"} (${detail || "άγνωστο σφάλμα"}).`;
}
