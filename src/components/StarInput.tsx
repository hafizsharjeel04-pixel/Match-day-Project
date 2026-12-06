export function StarInput({ name = "stars" }: { name?: string }) {
  return (
    <fieldset>
      <legend className="label">Your rating</legend>
      <div className="flex flex-row-reverse justify-end gap-1">
        {[5, 4, 3, 2, 1].map((n) => (
          <label key={n} className="cursor-pointer">
            <input type="radio" name={name} value={n} required className="peer sr-only" />
            <span className="rounded-lg border border-slate-300 px-2.5 py-1 text-sm peer-checked:border-amber-400 peer-checked:bg-amber-50 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500">
              {n} ★
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
