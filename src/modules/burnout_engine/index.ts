import type { BurnoutEngine } from "@/shared/contracts/engine";

import { exportIcs } from "./core/ics_export";
import { simulate } from "./core/load_model";
import { applyCuts, rebalance } from "./core/rebalance_solver";

export const burnoutEngine: BurnoutEngine = { simulate, rebalance, applyCuts, exportIcs };
export { applyCuts, exportIcs, rebalance, simulate };
