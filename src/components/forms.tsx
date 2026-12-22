"use client";
import { startTransition, useActionState } from "react";
import type { State } from "@/app/actions/auth";

/** Shows the action's result, and keeps what was typed when it fails. */
export function ActionForm({ action, children, submit, className = "space-y-4" }:
  { action: (s: State, f: FormData) => Promise<State>; children: React.ReactNode; submit: string; className?: string }) {
  const [state, run, busy] = useActionState(action, {});
  return (
    <form action={run} className={className} onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => run(data)); }}>
      {children}
      {state.error && <p role="alert" className="text-sm font-medium text-red-600">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm font-medium text-green-600">{state.ok}</p>}
      <button className="btn" disabled={busy}>{busy ? "Working…" : submit}</button>
    </form>
  );
}
export function ShareButton({ title }: { title: string }) {
  return (
    <button type="button" className="btn-ghost" onClick={async (e) => {
      const el = e.currentTarget, url = location.href.split("?")[0];
      try {
        if (navigator.share) await navigator.share({ title, url });
        else { await navigator.clipboard.writeText(url); el.textContent = "Link copied"; }
      } catch { /* share sheet dismissed */ }
    }}>Share</button>
  );
}
