import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      setSession(data.session);
      if (error) setMessage(error.message);
      setLoading(false);
    }).catch(() => { if (alive) { setMessage("Não foi possível verificar a sessão."); setLoading(false); } });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setLoading(false);
    });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const result = mode === "login"
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });
      if (result.error) setMessage(result.error.message);
      else if (mode === "signup" && !result.data.session) setMessage("Confira seu e-mail para confirmar a conta e depois entre.");
    } catch {
      setMessage("Não foi possível conectar. Verifique a internet e tente novamente.");
    } finally { setBusy(false); }
  }

  if (loading) return <div className="min-h-screen bg-background p-8 text-foreground">Verificando sua conta…</div>;
  if (session) return <><div className="mx-auto flex max-w-2xl justify-end px-4 pt-3"><button className="text-xs text-muted-foreground underline" onClick={() => void supabase.auth.signOut()}>Sair da conta</button></div>{children}</>;
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <form onSubmit={submit} className="card-elev w-full max-w-sm space-y-4 p-6">
        <h1 className="text-2xl font-semibold">Artful Flow</h1>
        <p className="text-sm text-muted-foreground">{mode === "login" ? "Entre na sua conta" : "Crie sua conta"}</p>
        <label className="block text-sm">E-mail<input className="mt-1 w-full rounded border border-input bg-surface-2 p-2" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="block text-sm">Senha<input className="mt-1 w-full rounded border border-input bg-surface-2 p-2" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {message && <p role="status" className="text-sm text-foreground">{message}</p>}
        <button disabled={busy} className="w-full rounded bg-primary p-2 text-primary-foreground disabled:opacity-50">{busy ? "Aguarde…" : mode === "login" ? "Entrar" : "Criar conta"}</button>
        <button type="button" className="w-full text-sm text-muted-foreground underline" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setMessage(""); }}>{mode === "login" ? "Criar uma conta" : "Já tenho uma conta"}</button>
      </form>
    </main>
  );
}
