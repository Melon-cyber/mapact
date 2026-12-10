/** Выбор пресета в один клик (AC-1); «My plan» отмечает, что задачи уже правили. */
import type { Preset, PresetId } from "@/shared/contracts/preset";

type Props = Readonly<{
  presets: readonly Preset[];
  active: PresetId | null;
  onPick: (id: PresetId) => void;
}>;

export function PresetBar({ presets, active, onPick }: Props) {
  return (
    <nav aria-label="Example weeks" className="flex flex-wrap gap-2">
      {presets.map((p) => (
        <button
          key={p.id}
          type="button"
          aria-pressed={active === p.id}
          title={p.summary}
          onClick={() => {
            onPick(p.id);
          }}
          className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${active === p.id ? "border-night bg-night text-sheet" : "border-rule bg-sheet hover:border-night"}`}
        >
          {p.title}
        </button>
      ))}
      {active === null && (
        <span className="rounded-full border border-dashed border-night px-3.5 py-1.5 text-sm font-semibold">
          My plan
        </span>
      )}
    </nav>
  );
}
