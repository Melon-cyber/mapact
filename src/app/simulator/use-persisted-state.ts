"use client";

/**
 * Состояние симулятора с сохранением в localStorage ("mapact:v1"). Чтение — только после mount,
 * чтобы не разойтись с серверным HTML; битые или старые данные отбрасываются по Zod.
 */
import { type Dispatch, useEffect, useReducer, useRef } from "react";

import { DEFAULT_PRESET_ID, presetById } from "@/shared/presets";
import { localDateIso } from "@/shared/time";

import {
  type Action,
  reducer,
  repairStored,
  type SimState,
  SimStateSchema,
  stateFromPreset,
} from "./state";

const STORAGE_KEY = "mapact:v1";
/** Дата до mount: понедельник, чтобы первый кадр выглядел правдоподобно. Сразу после mount — «сегодня». */
const PLACEHOLDER_DATE = "2026-12-14";

function readStored(): SimState | undefined {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return undefined;
    const parsed = SimStateSchema.safeParse(repairStored(JSON.parse(raw)));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

export function usePersistedState(): readonly [SimState, Dispatch<Action>] {
  const [state, dispatch] = useReducer(reducer, presetById(DEFAULT_PRESET_ID), (p) =>
    stateFromPreset(p, PLACEHOLDER_DATE),
  );
  // Пока состояние — исходное (до чтения localStorage), сохранять нечего: иначе затрём план пользователя.
  const initial = useRef(state);

  useEffect(() => {
    const stored = readStored();
    const today = localDateIso(new Date());
    if (stored === undefined) dispatch({ type: "set-start-date", startDateIso: today });
    else
      dispatch({
        type: "restore",
        state: stored.presetId === null ? stored : { ...stored, startDateIso: today },
      });
  }, []);

  useEffect(() => {
    if (state === initial.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Приватный режим или переполнение: план просто не сохранится, симулятор работает.
    }
  }, [state]);

  return [state, dispatch];
}
