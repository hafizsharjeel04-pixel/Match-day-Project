"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** Uploads images to Supabase Storage (bucket "media", folder = user id) and stores URLs in a hidden input. */
export function ImageUpload({ name, userId, initial = [], multiple = false, label = "Photo" }:
  { name: string; userId: string; initial?: string[]; multiple?: boolean; label?: string }) {
  const [urls, setUrls] = useState<string[]>(initial.filter(Boolean));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const added: string[] = [];
    for (const file of Array.from(files)) {
      if (file.size > 5 * 1024 * 1024) { setError("Each image must be under 5 MB"); continue; }
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${userId}/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("media").upload(path, file, { contentType: file.type });
      if (upErr) { setError(upErr.message); continue; }
      added.push(supabase.storage.from("media").getPublicUrl(path).data.publicUrl);
    }
    setUrls((prev) => (multiple ? [...prev, ...added].slice(0, 8) : added.slice(0, 1).length ? added.slice(0, 1) : prev));
    setBusy(false);
  }

  return (
    <div>
      <span className="label">{label}</span>
      <input type="hidden" name={name} value={multiple ? JSON.stringify(urls) : urls[0] ?? ""} />
      <div className="flex flex-wrap gap-2">
        {urls.map((u) => (
          <div key={u} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt="" className="h-20 w-28 rounded-lg object-cover" />
            <button type="button" aria-label="Remove image" onClick={() => setUrls(urls.filter((x) => x !== u))}
              className="absolute right-1 top-1 rounded-full bg-black/60 px-1.5 text-xs text-white">✕</button>
          </div>
        ))}
        <label className="flex h-20 w-28 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-xs text-slate-500 hover:border-brand-500">
          {busy ? "Uploading…" : "+ Add image"}
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple={multiple} className="sr-only"
            onChange={(e) => onFiles(e.target.files)} disabled={busy} />
        </label>
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
