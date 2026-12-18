(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SepersenLogic = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const VERSION = 3;
  const RITUAL_MAX = 10;
  const IDE_MAX = 50;
  const MOODS = ["Segar", "Tenang", "Biasa", "Lelah", "Berat"];
  const MODES = ["bengong", "fokus", "rem"];

  const DEFAULT_RITUALS = [
    { id: "r1", name: "Bangun tanpa scroll", part: "pagi" },
    { id: "r2", name: "Minum air putih", part: "pagi" },
    { id: "r3", name: "Rapikan kasur", part: "pagi" },
    { id: "r4", name: "Taruh HP di luar kamar", part: "malam" },
    { id: "r5", name: "Tulis jurnal 1 menit", part: "malam" },
    { id: "r6", name: "Tidur sebelum larut", part: "malam" }
  ];

  const pad = (n) => String(n).padStart(2, "0");

  function clampInt(value, min, max, fallback) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  }

  function str(value, max) {
    if (typeof value !== "string") return "";
    return value.replace(/\s+/g, " ").trim().slice(0, max);
  }

  function isTime(value) {
    return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  }

  function todayKey(date) {
    const d = date instanceof Date ? date : new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function parseKey(key) {
    const parts = String(key).split("-").map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function isDayKey(key) {
    if (typeof key !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
    return todayKey(parseKey(key)) === key;
  }

  function addDays(key, delta) {
    const d = parseKey(key);
    d.setDate(d.getDate() + delta);
    return todayKey(d);
  }

  function lastNDays(nowKey, count) {
    const out = [];
    for (let i = count - 1; i >= 0; i--) out.push(addDays(nowKey, -i));
    return out;
  }

  function weekKeys(nowKey) {
    return lastNDays(nowKey, 7);
  }

  function blankDay() {
    return {
      win: "",
      mood: "",
      meals: [0, 0, 0],
      water: 0,
      checks: {},
      j: null,
      calmSec: 0,
      focusSec: 0,
      restSec: 0,
      niatFired: [],
      mealFired: []
    };
  }

  function blankState() {
    return {
      v: VERSION,
      updatedAt: new Date().toISOString(),
      set: {
        nama: "",
        t: ["07:00", "12:00", "19:00"],
        w: 8,
        notif: false,
        buzz: false,
        seen: false,
        lastExport: 0
      },
      rituals: DEFAULT_RITUALS.map((r) => ({ id: r.id, name: r.name, part: r.part })),
      days: {},
      ide: [],
      niat: [],
      timer: null
    };
  }

  function normalizeTimes(value) {
    const out = ["07:00", "12:00", "19:00"];
    if (Array.isArray(value)) {
      out.forEach((_, i) => {
        if (isTime(value[i])) out[i] = value[i];
      });
    }
    return out;
  }

  function normalizeRituals(value) {
    if (!Array.isArray(value)) return DEFAULT_RITUALS.map((r) => ({ id: r.id, name: r.name, part: r.part }));
    const seen = new Set();
    const out = [];
    value.forEach((item, i) => {
      if (!item || typeof item !== "object") return;
      const name = str(item.name, 40);
      if (!name) return;
      let id = typeof item.id === "string" && item.id ? item.id.slice(0, 32) : "r" + (i + 1);
      while (seen.has(id)) id = id + "-" + out.length;
      seen.add(id);
      out.push({ id: id, name: name, part: item.part === "malam" ? "malam" : "pagi" });
    });
    return out.slice(0, RITUAL_MAX);
  }

  function normalizeIde(value) {
    if (!Array.isArray(value)) return [];
    const out = [];
    value.forEach((item, i) => {
      if (!item) return;
      const text = str(typeof item === "string" ? item : item.text, 140);
      if (!text) return;
      const id = item && typeof item.id === "string" && item.id ? item.id.slice(0, 32) : "i" + i;
      const at = item && typeof item.at === "number" && Number.isFinite(item.at) ? item.at : 0;
      out.push({ id: id, text: text, at: at });
    });
    return out.slice(-IDE_MAX);
  }

  function normalizeNiat(value) {
    if (!Array.isArray(value)) return [];
    const out = [];
    value.forEach((item, i) => {
      if (!item || typeof item !== "object") return;
      const text = str(item.text, 140);
      if (!text || !isTime(item.time)) return;
      const id = typeof item.id === "string" && item.id ? item.id.slice(0, 32) : "n" + i;
      out.push({ id: id, text: text, time: item.time, repeat: !!item.repeat, done: !!item.done });
    });
    return out;
  }

  function normalizeTimer(value) {
    if (!value || typeof value !== "object" || MODES.indexOf(value.mode) === -1) return null;
    const total = clampInt(value.total, 60, 3600, 600);
    const remaining = clampInt(value.remaining, 0, total, total);
    const running = !!value.running;
    const endsAt = clampInt(value.endsAt, 0, Number.MAX_SAFE_INTEGER, 0);
    if (running && !endsAt) return { mode: value.mode, running: false, endsAt: 0, remaining: remaining, total: total };
    return { mode: value.mode, running: running, endsAt: endsAt, remaining: remaining, total: total };
  }

  function normalizeDay(value) {
    const d = blankDay();
    if (!value || typeof value !== "object") return d;
    d.win = str(value.win, 140);
    d.mood = MOODS.indexOf(value.mood) === -1 ? "" : value.mood;
    d.meals = [0, 1, 2].map((i) => (Array.isArray(value.meals) && value.meals[i] ? 1 : 0));
    d.water = clampInt(value.water, 0, 20, 0);
    if (value.checks && typeof value.checks === "object") {
      Object.keys(value.checks).forEach((k) => {
        if (value.checks[k]) d.checks[k] = 1;
      });
    }
    if (value.j && typeof value.j === "object") {
      const j = { a: str(value.j.a, 500), b: str(value.j.b, 500), c: str(value.j.c, 500) };
      d.j = j.a || j.b || j.c ? j : null;
    }
    d.calmSec = clampInt(value.calmSec, 0, 86400, 0);
    d.focusSec = clampInt(value.focusSec, 0, 86400, 0);
    d.restSec = clampInt(value.restSec, 0, 86400, 0);
    d.niatFired = Array.isArray(value.niatFired)
      ? value.niatFired.filter((x) => typeof x === "string").slice(-50)
      : [];
    d.mealFired = Array.isArray(value.mealFired)
      ? value.mealFired.filter((x) => typeof x === "string").slice(-10)
      : [];
    return d;
  }

  function normalize(raw) {
    const s = blankState();
    if (!raw || typeof raw !== "object") return s;
    const set = raw.set && typeof raw.set === "object" ? raw.set : {};
    s.set.nama = str(set.nama, 24);
    s.set.t = normalizeTimes(set.t);
    s.set.w = clampInt(set.w, 1, 20, 8);
    s.set.notif = !!set.notif;
    s.set.buzz = !!set.buzz;
    s.set.seen = !!set.seen;
    s.set.lastExport = clampInt(set.lastExport, 0, Number.MAX_SAFE_INTEGER, 0);
    s.rituals = normalizeRituals(raw.rituals);
    s.ide = normalizeIde(raw.ide);
    s.niat = normalizeNiat(raw.niat);
    s.days = {};
    if (raw.days && typeof raw.days === "object") {
      Object.keys(raw.days).forEach((k) => {
        if (isDayKey(k)) s.days[k] = normalizeDay(raw.days[k]);
      });
    }
    s.timer = normalizeTimer(raw.timer);
    s.updatedAt = typeof raw.updatedAt === "string" ? raw.updatedAt : new Date().toISOString();
    return s;
  }

  function migrateV2(old) {
    const s = blankState();
    const set = old && old.set && typeof old.set === "object" ? old.set : {};
    s.set.t = normalizeTimes(set.t);
    s.set.w = clampInt(set.w, 1, 20, 8);
    s.set.notif = !!set.n;
    s.set.buzz = !!set.h;
    s.set.seen = !!set.seen;

    const names = Array.isArray(set.rit) ? set.rit : DEFAULT_RITUALS.map((r) => r.name);
    s.rituals = [];
    names.forEach((name, i) => {
      const clean = str(name, 40);
      if (!clean) return;
      s.rituals.push({ id: "r" + (i + 1), name: clean, part: i < 3 ? "pagi" : "malam" });
    });
    s.rituals = s.rituals.slice(0, RITUAL_MAX);

    const days = old && old.days && typeof old.days === "object" ? old.days : {};
    Object.keys(days).forEach((k) => {
      if (!isDayKey(k)) return;
      const d = days[k];
      if (!d || typeof d !== "object") return;
      const nd = blankDay();
      nd.win = str(d.win, 140);
      nd.mood = MOODS.indexOf(d.mood) === -1 ? "" : d.mood;
      nd.meals = [0, 1, 2].map((i) => (Array.isArray(d.m) && d.m[i] ? 1 : 0));
      nd.water = clampInt(d.w, 0, 20, 0);
      if (d.j && typeof d.j === "object") {
        const j = { a: str(d.j.a, 500), b: str(d.j.b, 500), c: str(d.j.c, 500) };
        nd.j = j.a || j.b || j.c ? j : null;
      }
      if (Array.isArray(d.r)) {
        d.r.forEach((v, i) => {
          if (v && str(names[i], 40)) nd.checks["r" + (i + 1)] = 1;
        });
      }
      nd.calmSec = clampInt(d.calm, 0, 1440, 0) * 60;
      nd.focusSec = clampInt(d.fokus, 0, 1440, 0) * 60;
      nd.restSec = clampInt(d.rem, 0, 1440, 0) * 60;
      s.days[k] = nd;
    });

    if (Array.isArray(old.ide)) {
      old.ide.forEach((item, i) => {
        const text = str(item && item.t, 140);
        if (!text) return;
        const at = item && isDayKey(item.k)
          ? parseKey(item.k).getTime()
          : 0;
        s.ide.push({ id: "i" + i, text: text, at: at });
      });
      s.ide = s.ide.slice(-IDE_MAX);
    }

    if (Array.isArray(old.niat)) {
      old.niat.forEach((item, i) => {
        const text = str(item && item.apa, 140);
        if (!text || !item || !isTime(item.jam)) return;
        s.niat.push({ id: "n" + i, text: text, time: item.jam, repeat: !!item.ulang, done: !!item.bunyi });
      });
    }

    return s;
  }

  function migrate(raw) {
    if (!raw || typeof raw !== "object") return blankState();
    if (raw.v === VERSION) return normalize(raw);
    if (raw.set || raw.days) return migrateV2(raw);
    return blankState();
  }

  function sanitizeImport(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Bukan berkas Sepersen.");
    if (raw.v === VERSION) return normalize(raw);
    if (raw.set && raw.days) return migrateV2(raw);
    throw new Error("Bukan berkas Sepersen.");
  }

  function isHeavy(day) {
    return !!day && (day.mood === "Lelah" || day.mood === "Berat");
  }

  function ringTotal(state, day) {
    return 5 + (isHeavy(day) ? 0 : state.rituals.length);
  }

  function ringFlags(state, day) {
    const flags = [!!day.win];
    day.meals.forEach((m) => flags.push(!!m));
    flags.push(day.water >= state.set.w);
    if (!isHeavy(day)) {
      state.rituals.forEach((r) => flags.push(!!day.checks[r.id]));
    }
    return flags;
  }

  function ringDone(state, day) {
    return ringFlags(state, day).filter(Boolean).length;
  }

  function summarize(state, nowKey) {
    const keys = weekKeys(nowKey);
    const out = {
      keys: keys,
      days: [],
      win: 0,
      journal: 0,
      water: 0,
      waterDays: 0,
      ritual: 0,
      calmSec: 0,
      focusSec: 0,
      restSec: 0,
      done: 0,
      total: 0,
      bestKey: "",
      bestDone: 0,
      sessions: 0
    };
    keys.forEach((key) => {
      const day = normalizeDay(state.days[key]);
      const done = ringDone(state, day);
      const total = ringTotal(state, day);
      out.days.push({ key: key, day: day, done: done, total: total });
      if (day.win) out.win++;
      if (day.j) out.journal++;
      out.water += day.water;
      if (day.water >= state.set.w) out.waterDays++;
      out.ritual += state.rituals.filter((r) => day.checks[r.id]).length;
      if (day.calmSec) out.sessions++;
      if (day.focusSec) out.sessions++;
      if (day.restSec) out.sessions++;
      out.calmSec += day.calmSec;
      out.focusSec += day.focusSec;
      out.restSec += day.restSec;
      out.done += done;
      out.total += total;
      if (done >= out.bestDone) {
        out.bestDone = done;
        out.bestKey = key;
      }
    });
    return out;
  }

  function heat(state, nowKey, count) {
    const n = count || 28;
    return lastNDays(nowKey, n).map((key) => {
      const day = normalizeDay(state.days[key]);
      const total = ringTotal(state, day);
      const done = ringDone(state, day);
      return { key: key, done: done, total: total, ratio: total ? done / total : 0 };
    });
  }

  function minutes(sec) {
    return Math.round((Number(sec) || 0) / 60);
  }

  return {
    VERSION: VERSION,
    RITUAL_MAX: RITUAL_MAX,
    IDE_MAX: IDE_MAX,
    MOODS: MOODS,
    MODES: MODES,
    DEFAULT_RITUALS: DEFAULT_RITUALS,
    clampInt: clampInt,
    str: str,
    isTime: isTime,
    todayKey: todayKey,
    parseKey: parseKey,
    isDayKey: isDayKey,
    addDays: addDays,
    lastNDays: lastNDays,
    weekKeys: weekKeys,
    blankDay: blankDay,
    blankState: blankState,
    normalizeDay: normalizeDay,
    normalize: normalize,
    normalizeTimer: normalizeTimer,
    migrate: migrate,
    migrateV2: migrateV2,
    sanitizeImport: sanitizeImport,
    isHeavy: isHeavy,
    ringTotal: ringTotal,
    ringFlags: ringFlags,
    ringDone: ringDone,
    summarize: summarize,
    heat: heat,
    minutes: minutes
  };
});
