"use client";
import { useEffect, useState } from "react";
import { DEFAULT_LANG, dirOf, isLang, strings, type ErrorCode, type Lang } from "@/lib/i18n";
import { DEFAULT_PART, PARTS, type Part } from "@/lib/models";
import { shrinkImage } from "@/lib/resize";
import { UploadBox } from "./UploadBox";

type Result = { image: string; seconds: number; lock: string; costUsd: number };

export function TryOn() {
  const [lang, setLang] = useState<Lang>(DEFAULT_LANG);
  const [person, setPerson] = useState<File | null>(null);
  const [garment, setGarment] = useState<File | null>(null);
  const [part, setPart] = useState<Part>(DEFAULT_PART);
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const t = strings[lang];

  // ?lang=en opens the page in English, so a shared link can pick the language.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("lang");
    if (isLang(wanted)) Promise.resolve().then(() => setLang(wanted));
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dirOf(lang);
  }, [lang]);

  // Real elapsed time while waiting: the honest version of a progress bar.
  useEffect(() => {
    if (!busy) return;
    const t0 = Date.now();
    const id = setInterval(() => setElapsed(Math.round((Date.now() - t0) / 1000)), 500);
    return () => clearInterval(id);
  }, [busy]);

  async function submit() {
    if (!person || !garment || busy) return;
    setElapsed(0);
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const form = new FormData();
      form.set("person", await shrinkImage(person), "person.jpg");
      form.set("garment", await shrinkImage(garment), "garment.jpg");
      form.set("part", part);
      form.set("lang", lang);
      const res = await fetch("/api/demo/tryon", { method: "POST", body: form });
      const json = (await res.json()) as Result & { error?: ErrorCode };
      if (!res.ok) setError(json.error ?? "failed");
      else setResult(json);
    } catch {
      setError("failed");
    } finally {
      setBusy(false);
    }
  }

  const ready = Boolean(person && garment);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 pb-12 pt-5">
      <header className="flex items-center justify-between">
        <span className="text-muted text-sm">{t.eyebrow}</span>
        <button type="button" onClick={() => setLang(lang === "ar" ? "en" : "ar")} className="rounded-full border border-line px-3 py-1 text-sm">
          {t.switchTo}
        </button>
      </header>

      {result ? (
        <section className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between">
            <h1 className="text-2xl font-semibold">{t.resultCaption}</h1>
            <span className="text-muted text-sm">{t.tookSeconds(Math.round(result.seconds))}</span>
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-line bg-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={result.image} alt="" className="w-full" />
            {result.lock === "face" && (
              <span className="absolute start-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-medium backdrop-blur">✓ {t.faceKept}</span>
            )}
          </div>
          <div className="flex gap-3">
            <a href={result.image} download="fitting-room.jpg" className="flex-1 rounded-full bg-ink px-5 py-3 text-center font-medium text-paper">
              {t.save}
            </a>
            <button type="button" onClick={() => setResult(null)} className="flex-1 rounded-full border border-line px-5 py-3 font-medium">
              {t.tryAnother}
            </button>
          </div>
        </section>
      ) : (
        <>
          <section>
            <h1 className="text-3xl font-semibold leading-tight text-balance">{t.headline}</h1>
            <p className="text-muted mt-2">{t.sub}</p>
          </section>

          <section className="grid grid-cols-2 gap-3">
            <UploadBox label={t.youLabel} hint={t.youHint} addText={t.add} replaceText={t.replace} file={person} onPick={setPerson} disabled={busy} />
            <UploadBox label={t.garmentLabel} hint={t.garmentHint} addText={t.add} replaceText={t.replace} file={garment} onPick={setGarment} disabled={busy} />
          </section>

          <section className="flex flex-col gap-2">
            <span className="font-medium">{t.partTitle}</span>
            <div className="flex gap-2">
              {PARTS.map((key) => (
                <button
                  key={key}
                  type="button"
                  disabled={busy}
                  onClick={() => setPart(key)}
                  className={
                    "flex-1 rounded-full border px-3 py-2 text-sm " +
                    (part === key ? "border-ink bg-ink text-paper" : "border-line bg-card text-muted")
                  }
                >
                  {t.parts[key]}
                </button>
              ))}
            </div>
          </section>

          {error && <p className="rounded-2xl border border-clay/40 bg-clay-soft px-4 py-3 text-sm">{t.errors[error] ?? t.errors.failed}</p>}

          {busy ? (
            <div className="flex flex-col items-center gap-1 rounded-2xl border border-line bg-card px-4 py-5">
              <span className="font-medium">{t.waiting}</span>
              <span className="text-muted text-sm" dir="ltr">
                {t.elapsed(elapsed)}
              </span>
              <span className="text-muted text-xs">{t.loadingNote}</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={!ready}
              onClick={submit}
              className="rounded-full bg-ink px-5 py-4 text-lg font-medium text-paper disabled:bg-line disabled:text-muted"
            >
              {ready ? t.tryOn : t.needBoth}
            </button>
          )}

          <footer className="text-muted flex flex-col gap-1 text-center text-sm">
            <span>{t.ownPhoto}</span>
            <span>{t.privacy}</span>
          </footer>
        </>
      )}
    </main>
  );
}
