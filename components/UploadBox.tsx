"use client";
import { useEffect, useId, useMemo } from "react";

type Props = {
  label: string;
  hint: string;
  addText: string;
  replaceText: string;
  file: File | null;
  onPick: (file: File | null) => void;
  disabled?: boolean;
};

/** One photo slot. On a phone the file input offers camera or gallery by itself. */
export function UploadBox({ label, hint, addText, replaceText, file, onPick, disabled }: Props) {
  const id = useId();
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="font-medium">{label}</span>
        <span className="text-muted text-sm">{hint}</span>
      </div>
      <label
        htmlFor={id}
        className={
          "relative block aspect-[3/4] overflow-hidden rounded-2xl border border-line bg-card " +
          (disabled ? "opacity-60" : "cursor-pointer active:scale-[0.99]")
        }
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted">
            <span className="grid h-12 w-12 place-items-center rounded-full border border-line text-2xl leading-none">+</span>
            <span className="text-sm">{addText}</span>
          </span>
        )}
        {url && (
          <span className="absolute bottom-2 start-2 rounded-full bg-white/90 px-3 py-1 text-xs font-medium backdrop-blur">{replaceText}</span>
        )}
      </label>
      <input
        id={id}
        type="file"
        accept="image/*"
        className="sr-only"
        disabled={disabled}
        onChange={(e) => onPick(e.target.files?.[0] ?? null)}
        onClick={(e) => ((e.target as HTMLInputElement).value = "")}
      />
    </div>
  );
}
