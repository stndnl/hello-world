'use strict';

// Every piece of interface text lives here. To add Slovak, copy the `en`
// block to `sk`, translate the values, and set LANG to 'sk'.
// {name} placeholders are filled in by t().
const STRINGS = {
  en: {
    locale: 'en-GB',
    appName: 'Fasting',

    tabTimer: 'Timer',
    tabHistory: 'History',
    tabStats: 'Stats',

    // Timer
    startFast: 'Start fast',
    endFast: 'End fast',
    elapsed: 'Elapsed',
    readyToStart: 'Ready to start',
    target: 'Target',
    custom: 'Custom',
    startedAt: 'Started {when}',
    timeLeft: '{dur} to go',
    pastTarget: '{dur} past target',
    targetLine: '{h} target',
    targetAt: 'done at {time}',
    targetReachedAt: 'reached at {time}',
    lastFast: 'Last fast: {dur}, ended {when}',
    noFastsYet: 'No fasts yet. Tap Start when you begin.',
    markCheatToday: 'Mark today as a cheat day',
    cheatTodayOn: 'Today is a cheat day · Undo',
    today: 'Today',
    yesterday: 'Yesterday',

    // Fast editor
    fastComplete: 'Fast complete',
    fastCompleteHint: 'Times wrong? Fix them here.',
    editFast: 'Edit fast',
    editStart: 'Edit start time',
    addFast: 'Add a fast',
    startLabel: 'Start',
    endLabel: 'End',
    targetHoursLabel: 'Target (hours)',
    durationIs: 'Duration: {dur}',
    save: 'Save',
    done: 'Done',
    cancel: 'Cancel',
    close: 'Close',
    delete: 'Delete',
    edit: 'Edit',
    ok: 'OK',

    // Short fast prompt
    shortTitle: 'Save or discard?',
    shortMsg: 'This fast lasted only {dur}. Was it an accidental tap?',
    discard: 'Discard',
    keepFasting: 'Keep fasting',

    // Custom target
    customTitle: 'Custom target',
    customHint: 'Hours, between 1 and 72.',

    // History
    noFastsDay: 'No fasts on this day.',
    reached: 'Target reached',
    short: 'Short of target',
    cheatDay: 'Cheat day',
    markCheat: 'Mark as cheat day',
    unmarkCheat: 'Remove cheat day',
    deleteFastTitle: 'Delete this fast?',
    deleteFastMsg: '{start} → {end} ({dur}). This cannot be undone.',
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    targetShort: 'target {h}',

    // Stats
    periodWeek: 'This week',
    periodMonth: 'This month',
    periodAll: 'All time',
    totalHours: 'Total fasting hours',
    completedFasts: 'Completed fasts',
    daysWithFast: 'Days with a completed fast',
    avgLength: 'Average fast length',
    longest: 'Longest fast',
    reachedTarget: 'Reached their target',
    reachedValue: '{n} of {total} ({pct}%)',
    cheatDays: 'Cheat days',
    runningNote: 'The fast in progress is not counted until it ends.',

    // Settings
    settings: 'Settings',
    defaultTarget: 'Default target (hours)',
    data: 'Your data',
    dataNote: 'Stored only on this phone: {fasts} fasts, {cheats} cheat days.',
    exportCsv: 'Export as CSV',
    importCsv: 'Import from CSV',
    deleteAll: 'Delete all data',
    deleteAllTitle: 'Delete all data?',
    deleteAllMsg: 'Every fast, cheat day and setting will be removed from this phone.',
    deleteAllAgainTitle: 'Are you sure?',
    deleteAllAgainMsg: 'This cannot be undone. Export a backup first if you might want it back.',
    deleteEverything: 'Delete everything',
    deleted: 'All data deleted.',
    importTitle: 'Replace all data?',
    importMsg: 'The file has {fasts} fasts and {cheats} cheat days. They will replace everything currently on this phone.',
    replace: 'Replace',
    imported: 'Import complete: {fasts} fasts and {cheats} cheat days.',
    importFailed: 'Could not import',
    homeScreenTip: 'Always open the app from its home screen icon. A regular browser tab keeps separate data.',

    // Units
    durHM: '{h}h {m}m',
    hoursShort: '{h}h',
    hoursLong: '{h} h',

    // Errors
    errStartMissing: 'Please enter a start time.',
    errEndMissing: 'Please enter an end time.',
    errFuture: 'Times cannot be in the future.',
    errEndBeforeStart: 'The end must be after the start.',
    errOneRunning: 'A fast is already running. End it first.',
    errOverlap: 'This overlaps another fast ({when}).',
    theRunningFast: 'the one in progress',
    errTarget: 'Target must be between 1 and 72 hours.',
    importEmpty: 'The file is empty.',
    importNoHeader: 'This does not look like an export from this app (missing column "{col}").',
    importBadRow: 'Line {line} could not be read.',
    importOverlap: 'Line {line} overlaps another fast.',
    importEndBeforeStart: 'Line {line}: the end is before the start.',
    importRunning: 'The file has more than one fast in progress.',
  },
};

const LANG = 'en';

function t(key, vars) {
  const table = STRINGS[LANG] || STRINGS.en;
  let s = table[key] != null ? table[key] : STRINGS.en[key];
  if (s == null) return key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : ''));
  return s;
}
