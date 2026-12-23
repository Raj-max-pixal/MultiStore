"use client";
import { Glyph } from "@/components/icons";
import { useState } from "react";

export type Uploaded = { id: string; filename: string; size: number; sha256: string };
async function send(file: File, kind: "image" | "file", progress: (n: number) => void): Promise<Uploaded> {
  const json = async (r: Response) => {
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.error || "Upload failed.");
    return body;
  };
  const start = await json(await fetch("/api/upload", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename: file.name, size: file.size, kind }) }));
  await new Promise<void>((ok, no) => {
    const x = new XMLHttpRequest();
    x.open("PUT", start.url);
    x.upload.onprogress = (e) => progress(Math.round((e.loaded / e.total) * 100));
    x.onload = () => (x.status < 300 ? ok() : no(new Error("Upload failed.")));
    x.onerror = () => no(new Error("Network error during upload."));
    x.send(file);
  });
  return json(await fetch(`/api/upload/${start.id}`, { method: "POST" }));
}

/** Uploads straight away and submits only the upload ids with the surrounding form. */
export function Upload({ name, label, kind, max = 1, initial = [], onBusy }:
  { name: string; label: string; kind: "image" | "file"; max?: number; initial?: string[]; onBusy?: (d: number) => void }) {
  const [items, setItems] = useState<{ id: string; filename?: string }[]>(initial.map((id) => ({ id })));
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  async function pick(input: HTMLInputElement) {
    const files = [...(input.files ?? [])].slice(0, max === 1 ? 1 : max - items.length);
    input.value = "";
    setError("");
    onBusy?.(1);
    try {
      for (const f of files) {
        const done = await send(f, kind, (n) => setStatus(`Uploading ${f.name}: ${n}%`));
        setItems((old) => (max === 1 ? [done] : [...old, done]));
      }
    } catch (e) { setError((e as Error).message); }
    setStatus("");
    onBusy?.(-1);
  }
  return (
    <div>
      <label className="label">{label}
        <input type="file" className="input mt-1 text-sm" multiple={max > 1} disabled={!!status || (max > 1 && items.length >= max)}
          accept={kind === "image" ? "image/png,image/jpeg,image/webp,image/gif" : undefined} onChange={(e) => pick(e.currentTarget)} />
      </label>
      {status && <p className="text-sm text-mute" role="status">{status}</p>}
      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {items.map((it) => (
          <span key={it.id} className="flex items-center gap-2 rounded-xl border border-line p-1.5 text-sm">
            {kind === "image" ? <img src={`/media/${it.id}`} alt="Uploaded" className="h-14 rounded-lg" /> : <span><Glyph name="file" /> {it.filename}</span>}
            <button type="button" aria-label="Remove" className="px-2 text-mute" onClick={() => setItems(items.filter((x) => x.id !== it.id))}><Glyph name="close" /></button>
            <input type="hidden" name={name} value={it.id} />
          </span>
        ))}
      </div>
    </div>
  );
}
