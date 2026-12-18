const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("./logic.js");

test("state kosong punya bentuk lengkap", () => {
  const s = L.blankState();
  assert.equal(s.v, L.VERSION);
  assert.equal(s.rituals.length, 6);
  assert.deepEqual(s.set.t, ["07:00", "12:00", "19:00"]);
});

test("state rusak dinormalkan tanpa melempar", () => {
  const s = L.normalize({
    v: L.VERSION,
    set: { t: ["99:99", "12:00"], w: 500, nama: "  Dendy  " },
    rituals: [{ name: "" }, { name: "Olahraga", part: "sore" }, null],
    days: { "2026-13-01": {}, "2026-12-01": { water: -5, mood: "Hilang" } },
    ide: [{ text: "a".repeat(300) }],
    niat: [{ text: "masak", time: "25:00" }]
  });
  assert.deepEqual(s.set.t, ["07:00", "12:00", "19:00"]);
  assert.equal(s.set.w, 20);
  assert.equal(s.set.nama, "Dendy");
  assert.equal(s.rituals.length, 1);
  assert.equal(s.rituals[0].part, "pagi");
  assert.ok(!s.days["2026-13-01"]);
  assert.equal(s.days["2026-12-01"].water, 0);
  assert.equal(s.days["2026-12-01"].mood, "");
  assert.equal(s.ide[0].text.length, 140);
  assert.equal(s.niat.length, 0);
});

test("data lama sepersen:v2 termigrasi", () => {
  const s = L.migrateV2({
    set: { t: ["06:30", "12:00", "19:00"], w: 6, n: true, h: true, seen: true, rit: ["A", "", "C", "D", "E", "F"] },
    days: {
      "2026-11-01": { win: "ngopi", mood: "Tenang", m: [1, 0, 1], w: 3, j: { a: "syukur" }, r: [1, 0, 1, 0, 0, 0], calm: 10, fokus: 5, rem: 2 }
    },
    ide: [{ t: "ide lama", k: "2026-11-01" }],
    niat: [{ apa: "masak nasi", jam: "17:30", ulang: true, bunyi: false }]
  });
  const d = s.days["2026-11-01"];
  assert.equal(d.win, "ngopi");
  assert.deepEqual(d.meals, [1, 0, 1]);
  assert.equal(d.water, 3);
  assert.deepEqual(d.checks, { r1: 1, r3: 1 });
  assert.equal(d.calmSec, 600);
  assert.equal(d.focusSec, 300);
  assert.equal(d.restSec, 120);
  assert.equal(s.set.notif, true);
  assert.equal(s.set.buzz, true);
  assert.equal(s.set.t[0], "06:30");
  assert.equal(s.rituals.length, 5);
  assert.equal(s.ide[0].text, "ide lama");
  assert.equal(s.niat[0].repeat, true);
});

test("migrate memilih jalur sesuai bentuk data", () => {
  assert.equal(L.migrate({ v: L.VERSION, days: { "2026-12-01": { water: 2 } } }).days["2026-12-01"].water, 2);
  assert.equal(L.migrate({ days: {}, set: { w: 5 } }).set.w, 5);
  assert.equal(L.migrate("rusak").v, L.VERSION);
  assert.equal(L.migrate(null).rituals.length, 6);
});

test("impor menolak berkas asing", () => {
  assert.throws(() => L.sanitizeImport([1, 2]));
  assert.throws(() => L.sanitizeImport({ foo: 1 }));
  const ok = L.sanitizeImport({ v: L.VERSION, days: { "2026-12-01": { win: "tes" } } });
  assert.equal(ok.days["2026-12-01"].win, "tes");
});

test("mode hari berat menyusutkan cincin", () => {
  const s = L.blankState();
  const biasa = L.blankDay();
  const berat = Object.assign(L.blankDay(), { mood: "Berat" });
  assert.equal(L.ringTotal(s, biasa), 11);
  assert.equal(L.ringTotal(s, berat), 5);
  berat.win = "bangun";
  berat.meals = [1, 0, 0];
  berat.water = 8;
  assert.equal(L.ringDone(s, berat), 3);
  assert.equal(L.ringDone(s, biasa), 0);
});

test("ritual kosong tidak menambah segmen", () => {
  const s = L.blankState();
  s.rituals = [];
  assert.equal(L.ringTotal(s, L.blankDay()), 5);
});

test("minggu selalu 7 hari berakhir hari ini", () => {
  const keys = L.weekKeys("2026-03-01");
  assert.equal(keys.length, 7);
  assert.equal(keys[6], "2026-03-01");
  assert.equal(keys[0], "2026-02-23");
});

test("lompat tahun dan bulan benar", () => {
  assert.equal(L.addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(L.addDays("2026-03-01", -1), "2026-02-28");
});

test("ringkasan menghitung 7 hari", () => {
  const s = L.blankState();
  s.days["2026-12-18"] = Object.assign(L.blankDay(), {
    win: "a", water: 8, j: { a: "x", b: "", c: "" }, calmSec: 600, checks: { r1: 1 }
  });
  s.days["2026-12-17"] = Object.assign(L.blankDay(), { water: 4, focusSec: 900 });
  s.days["2026-12-01"] = Object.assign(L.blankDay(), { win: "lama", water: 20 });
  const sum = L.summarize(s, "2026-12-18");
  assert.equal(sum.win, 1);
  assert.equal(sum.journal, 1);
  assert.equal(sum.water, 12);
  assert.equal(sum.waterDays, 1);
  assert.equal(sum.calmSec, 600);
  assert.equal(sum.focusSec, 900);
  assert.equal(sum.days.length, 7);
  assert.equal(sum.bestKey, "2026-12-18");
});

test("panas 28 hari punya skala 0 sampai 1", () => {
  const s = L.blankState();
  s.days["2026-12-18"] = Object.assign(L.blankDay(), { win: "a", meals: [1, 1, 1], water: 8 });
  const cells = L.heat(s, "2026-12-18", 28);
  assert.equal(cells.length, 28);
  const last = cells[27];
  assert.equal(last.done, 5);
  assert.ok(last.ratio > 0 && last.ratio < 1);
  assert.equal(cells[0].ratio, 0);
});

test("timer tersimpan dinormalkan", () => {
  assert.equal(L.normalizeTimer({ mode: "tidur", total: 600 }), null);
  assert.equal(L.normalizeTimer({ mode: "fokus", running: true, endsAt: 0, total: 900, remaining: 900 }).running, false);
  const t = L.normalizeTimer({ mode: "rem", running: true, endsAt: 123, total: 600, remaining: 100 });
  assert.equal(t.mode, "rem");
  assert.equal(t.remaining, 100);
});
