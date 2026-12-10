/** Три встроенных пресета (AC-1). По умолчанию — Finals Week Collapse (60-Second Judge Test). */
import type { Preset, PresetId } from "../contracts/preset";
import { finalsWeekCollapse } from "./finals-week-collapse";
import { hackathonSchoolCrunch } from "./hackathon-school-crunch";
import { ieltsSprint7Days } from "./ielts-sprint-7-days";

export const PRESETS: readonly Preset[] = [
  finalsWeekCollapse,
  ieltsSprint7Days,
  hackathonSchoolCrunch,
];

export const DEFAULT_PRESET_ID: PresetId = "finals-week-collapse";

export function presetById(id: PresetId): Preset {
  return PRESETS.find((preset) => preset.id === id) ?? finalsWeekCollapse;
}
