// Test build only: the normal app, plus the functions the tests call.
import "../src/main.jsx";
import { readScheduleFile } from "../src/readers/index.js";
import { convertSchedule } from "../src/core/convert.js";
import { DEFAULT_OPTIONS } from "../src/xer/convert.js";
import { calculateSchedule, ScheduleModel } from "../src/engine/cpm.js";
import { runDcma } from "../src/quality/dcma.js";
import { simulationBase, simulationDefaults } from "../src/decide/engine.js";
import { runBlood, runJsAllDates } from "../src/risk/blood.js";
import { bloodDates } from "../src/risk/blood-dates.js";
import WASM from "../engine/sim.wasm";

window.__test = { readScheduleFile, convertSchedule, DEFAULT_OPTIONS, calculateSchedule, ScheduleModel, runDcma, simulationBase, simulationDefaults, runBlood, runJsAllDates, bloodDates, WASM };
