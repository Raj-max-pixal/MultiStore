"use client";
import { Glyph } from "@/components/icons";
import { startTransition, useActionState, useRef, useState } from "react";
import { publishProduct, updateProduct } from "@/app/actions/products";
import { Upload } from "./upload";
import { PLATFORMS } from "@/lib/platforms";

export type Initial = { id: string; category: string; name: string; summary: string; description: string; tags: string[]; platforms: string[]; developer: string;
  requirements: string; release_date: string; website_url: string; demo_url: string; video_url: string; icon_id: string | null; thumbnail_id: string | null; screenshots: string[] };
type Cat = { slug: string; name: string; icon: string };

export function ProductForm({ categories, initial: v, developer, maxMb }: { categories: Cat[]; initial?: Initial; developer: string; maxMb: number }) {
  const editing = !!v;
  const steps = ["Type", "Basics", "Media", "Details", editing ? "Links" : "Distribution", "Review"];
  const [state, run, busy] = useActionState(editing ? updateProduct : publishProduct, {});
  const [step, setStep] = useState(0);
  const [uploading, setUploading] = useState(0);
  const [summary, setSummary] = useState<[string, string][]>([]);
  const [hint, setHint] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const onBusy = (d: number) => setUploading((n) => n + d);
  const last = steps.length - 1;

  function go(to: number) {
    if (to > step) {
      const fields = form.current!.querySelectorAll<HTMLInputElement>(`[data-step="${step}"] :is(input,textarea,select)`);
      for (const f of fields) if (!f.reportValidity()) return;
      if (step === 0 && !new FormData(form.current!).get("category")) return setHint("Choose a product type to continue.");
    }
    setHint("");
    if (to === last) {
      const d = new FormData(form.current!);
      const s = (k: string) => String(d.get(k) || "—");
      setSummary([["Type", categories.find((c) => c.slug === d.get("category"))?.name ?? "—"], ["Name", s("name")], ["Summary", s("summary")],
        ["Platforms", d.getAll("platforms").join(", ") || "—"], ["Screenshots", String(d.getAll("screenshots").length)],
        ...(editing ? [] : [["Version", s("version")], ["File", d.get("upload_id") ? "Uploaded" : "—"], ["Download link", s("external_url")]] as [string, string][]),
        ["Website", s("website_url")]]);
    }
    setStep(to);
  }
  const text = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="label">{label}<input name={name} className="input mt-1" {...props} /></label>
  );
  const sect = (i: number) => ({ "data-step": i, hidden: step !== i, className: "space-y-4" });

  return (
    <form ref={form} action={run} noValidate className="panel space-y-5" onSubmit={(e) => {
      e.preventDefault();
      if (uploading) return;
      if (step < last) return go(step + 1);
      const data = new FormData(e.currentTarget);
      startTransition(() => run(data));
    }}>
      {v && <input type="hidden" name="id" value={v.id} />}
      <ol className="flex gap-1">
        {steps.map((s, i) => (
          <li key={s} className="flex-1">
            <button type="button" onClick={() => (i <= step ? setStep(i) : i === step + 1 && go(i))} className={`w-full border-t-4 pt-1 text-left text-xs ${i <= step ? "border-brand font-semibold" : "border-line text-mute"}`}>
              <span className="hidden sm:inline">{s}</span><span className="sm:hidden">{i + 1}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="font-display text-xl">{steps[step]}</p>

      <fieldset {...sect(0)}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {categories.map((c) => (
            <label key={c.slug} className="cursor-pointer rounded-xl border border-line p-3 has-checked:border-brand has-checked:bg-brand/10">
              <input type="radio" name="category" value={c.slug} defaultChecked={v?.category === c.slug} className="sr-only" />
              <Glyph name={c.slug} className="mr-2 size-5 text-brand" />{c.name}
            </label>
          ))}
        </div>
      </fieldset>
      <div {...sect(1)}>
        {text("name", "Product name", { required: true, minLength: 2, maxLength: 80, defaultValue: v?.name })}
        {text("summary", "Short description", { required: true, minLength: 10, maxLength: 160, defaultValue: v?.summary })}
        <label className="label">Full description<textarea name="description" required minLength={20} maxLength={8000} rows={7} className="input mt-1" defaultValue={v?.description} /></label>
        {text("tags", "Tags (comma separated)", { maxLength: 300, defaultValue: v?.tags.join(", ") })}
      </div>
      <div {...sect(2)}>
        <Upload name="icon_id" label="Logo (square works best)" kind="image" initial={v?.icon_id ? [v.icon_id] : []} onBusy={onBusy} />
        <Upload name="thumbnail_id" label="Thumbnail (16:9)" kind="image" initial={v?.thumbnail_id ? [v.thumbnail_id] : []} onBusy={onBusy} />
        <Upload name="screenshots" label="Screenshots and previews (up to 8)" kind="image" max={8} initial={v?.screenshots} onBusy={onBusy} />
      </div>
      <div {...sect(3)}>
        {text("developer", "Developer name", { maxLength: 80, defaultValue: v?.developer ?? developer })}
        <fieldset><legend className="label">Supported platforms</legend>
          <div className="flex flex-wrap gap-2">
            {PLATFORMS.map((p) => <label key={p} className="btn-ghost has-checked:border-brand has-checked:bg-brand/10"><input type="checkbox" name="platforms" value={p} defaultChecked={v?.platforms.includes(p)} />{p}</label>)}
          </div>
        </fieldset>
        {text("release_date", "Release date", { type: "date", defaultValue: v?.release_date })}
        <label className="label">Minimum requirements<textarea name="requirements" maxLength={1000} rows={2} className="input mt-1" defaultValue={v?.requirements} /></label>
      </div>
      <div {...sect(4)}>
        {!editing && <>
          {text("version", "Version", { required: true, maxLength: 30, defaultValue: "1.0.0" })}
          <Upload name="upload_id" label={`Downloadable file (up to ${maxMb} MB)`} kind="file" onBusy={onBusy} />
          {text("external_url", "Or an external download link", { type: "url", placeholder: "https://" })}
          <input type="hidden" name="changelog" value="" />
        </>}
        {text("website_url", "Website", { type: "url", placeholder: "https://", defaultValue: v?.website_url })}
        {text("demo_url", "Demo", { type: "url", placeholder: "https://", defaultValue: v?.demo_url })}
        {text("video_url", "Video (YouTube links play on the page)", { type: "url", placeholder: "https://", defaultValue: v?.video_url })}
      </div>
      <div {...sect(5)}>
        <dl className="divide-y divide-line">{summary.map(([k, val]) => <div key={k} className="flex gap-3 py-2"><dt className="w-32 shrink-0 text-mute">{k}</dt><dd className="min-w-0 break-words">{val}</dd></div>)}</dl>
        <label className="flex gap-2 text-sm"><input type="checkbox" required={!editing} defaultChecked={editing} />I have the right to distribute this, and it contains no malware.</label>
      </div>

      {(hint || state.error) && <p role="alert" className="text-sm font-medium text-red-600">{hint || state.error}</p>}
      {state.ok && <p role="status" className="text-sm font-medium text-green-600">{state.ok}</p>}
      <div className="flex justify-between gap-2">
        <button type="button" className="btn-ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
        {/* One button element per state, so a click on "Continue" can't turn into a submit. */}
        {step < last
          ? <button key="next" type="button" className="btn" disabled={uploading > 0} onClick={() => go(step + 1)}>{uploading ? "Uploading…" : "Continue"}</button>
          : <button key="send" type="submit" className="btn" disabled={busy || uploading > 0} onClick={(e) => {
              const box = form.current!.querySelector<HTMLInputElement>('[data-step="5"] input[type=checkbox]')!;
              if (!box.reportValidity()) e.preventDefault();
            }}>{busy ? "Working…" : editing ? "Save changes" : "Publish for FREE"}</button>}
      </div>
    </form>
  );
}
