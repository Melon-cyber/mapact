/** Выбор пресета в один клик (AC-1); «My plan» отмечает, что задачи уже правили. */
import type { Preset, PresetId } from "@/shared/contracts/preset";

type Props = Readonly<{
  presets: readonly Preset[];
  active: PresetId | null;
  onPick: (id: PresetId) => void;
}>;

export function PresetBar({ presets, active, onPick }: Props) {
  return (
    <nav
      aria-label="Example weeks"
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-0"
    >
      {presets.map((p) => (
        <button
          key={p.id}
          type="button"
          aria-pressed={active === p.id}
          title={p.summary}
          onClick={() => {
            onPick(p.id);
          }}
          className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap ${active === p.id ? "border-night bg-night text-sheet" : "border-transparent bg-sheet text-muted hover:text-ink"}`}
        >
          {p.title}
        </button>
      ))}
      {active === null && (
        <span className="shrink-0 rounded-full border border-dashed whitespace-nowrap border-night px-3.5 py-1.5 text-sm font-semibold">
          My plan
        </span>
      )}
    </nav>
  );
}
