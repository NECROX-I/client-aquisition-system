"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
export default function Login() {
  const router = useRouter();
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError("");
    const f = new FormData(e.currentTarget);
    const { error } = await supabase.auth.signInWithPassword({ email: String(f.get("email")), password: String(f.get("password")) });
    setBusy(false);
    if (error) setError(error.message); else router.replace("/");
  }
  const input = "w-full rounded border border-slate-300 bg-white p-2";
  return <main className="mx-auto max-w-sm p-6 pt-24"><h1 className="mb-6 text-2xl font-semibold">ELORA Studio</h1>
    <form onSubmit={submit} className="space-y-3">
      <input className={input} name="email" type="email" placeholder="Email" aria-label="Email" required />
      <input className={input} name="password" type="password" placeholder="Password" aria-label="Password" required />
      <button disabled={busy} className="w-full rounded bg-[#14213d] p-2 text-white">{busy ? "Signing in…" : "Sign in"}</button>
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </form></main>;
}
