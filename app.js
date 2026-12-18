(function () {
  "use strict";

  const L = window.SepersenLogic;
  const $ = function (s) { return document.querySelector(s); };
  const $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  const esc = function (s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  };
  const K = "sepersen:v3";
  const K_OLD = "sepersen:v2";
  const RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function loadState() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(K) || "null"); } catch (e) {}
    if (raw) return L.normalize(raw);
    let old = null;
    try { old = JSON.parse(localStorage.getItem(K_OLD) || "null"); } catch (e) {}
    if (old) return L.migrate(old);
    return L.blankState();
  }

  let S = loadState();
  let T = L.todayKey();

  function save() {
    S.updatedAt = new Date().toISOString();
    try { localStorage.setItem(K, JSON.stringify(S)); } catch (e) {}
  }

  function day(key) {
    const k = key || T;
    if (!S.days[k]) S.days[k] = L.blankDay();
    return S.days[k];
  }

  function readDay(key) { return L.normalizeDay(S.days[key]); }

  let toastTimer = 0;

  // Ketikan yang belum disimpan tetap ada saat layar dirender ulang.
  const drafts = {};
  [["#win", "win"], ["#j1", "j0"], ["#j2", "j1"], ["#j3", "j2"]].forEach(function (pair) {
    $(pair[0]).addEventListener("input", function () { drafts[pair[1]] = true; });
  });

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2400);
  }

  function flash(id) {
    const el = $(id);
    el.hidden = false;
    setTimeout(function () { el.hidden = true; }, 2600);
  }

  function buzz(p) {
    if (!S.set.buzz || !navigator.vibrate) return;
    try { navigator.vibrate(p); } catch (e) {}
  }

  function tween(el, to, ms) {
    const dur = ms || 600;
    const from = Number(el.dataset.v || 0);
    el.dataset.v = String(to);
    if (RM || from === to) { el.textContent = String(to); return; }
    const t0 = performance.now();
    function frame(t) {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(from + (to - from) * e));
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function greeting() {
    const h = new Date().getHours();
    const part = h < 11 ? "Selamat pagi" : h < 15 ? "Selamat siang" : h < 18 ? "Selamat sore" : "Selamat malam";
    const who = S.set.nama ? ", " + S.set.nama : "";
    const date = new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" });
    return part + who + " · " + date;
  }

  function fmtDay(key) {
    return new Date(key + "T00:00:00").toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" });
  }

  function fmtShort(ts) {
    if (!ts) return "ide";
    return new Date(ts).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  }

  function lastWin() {
    const keys = Object.keys(S.days)
      .filter(function (k) { return k !== T && S.days[k] && S.days[k].win; })
      .sort()
      .reverse();
    return keys.length ? S.days[keys[0]].win : "";
  }

  function renderOrb() {
    const d = day();
    const total = L.ringTotal(S, d);
    const flags = L.ringFlags(S, d);
    const done = flags.filter(Boolean).length;
    const svg = $("#segs");
    const C = 2 * Math.PI * 88;
    if (svg.dataset.n !== String(total)) {
      svg.dataset.n = String(total);
      const gap = total > 1 ? 9 : 0;
      const seg = C / total - gap;
      let html = "";
      for (let i = 0; i < total; i++) {
        html += '<circle class="sg" cx="110" cy="110" r="88" stroke-dasharray="' + seg + " " + (C - seg) +
          '" transform="rotate(' + (i * 360 / total - 88) + ' 110 110)" style="--d:' + (i * 70 + 150) + 'ms"/>';
      }
      svg.innerHTML = html;
    }
    Array.prototype.forEach.call(svg.children, function (el, i) {
      el.classList.toggle("on", !!flags[i]);
    });
    tween($("#cnt"), done);
    $("#cntSub").textContent = "dari " + total + " hal kecil";
    $("#orb").style.setProperty("--p", total ? String(done / total) : "0");
    $("#orb").setAttribute("aria-label", done + " dari " + total + " hal kecil hari ini");
  }

  function renderMoods() {
    $("#moods").innerHTML = L.MOODS.map(function (m) {
      return '<button class="chip" data-m="' + m + '">' + m + "</button>";
    }).join("");
  }

  function renderGlasses(d) {
    const gl = $("#glasses");
    const n = Math.min(20, Math.max(S.set.w, d.water));
    if (gl.children.length !== n) {
      let html = "";
      for (let i = 0; i < n; i++) {
        html += '<button class="g" data-g="' + i + '" aria-label="Gelas ' + (i + 1) + '"><i></i></button>';
      }
      gl.innerHTML = html;
    }
    Array.prototype.forEach.call(gl.children, function (b, i) {
      b.classList.toggle("on", i < d.water);
      b.setAttribute("aria-pressed", i < d.water ? "true" : "false");
    });
  }

  function ritualList() {
    const d = day();
    const heavy = L.isHeavy(d);
    let html = "";
    ["pagi", "malam"].forEach(function (part) {
      const items = S.rituals.filter(function (r) { return r.part === part; });
      if (!items.length) return;
      html += '<h3 class="part">' + (part === "pagi" ? "Pagi" : "Malam") + "</h3>";
      items.forEach(function (r) {
        const on = !!d.checks[r.id];
        html += '<div class="ritualRow"><label class="ritualLabel"><input type="checkbox" data-rit="' + esc(r.id) + '"' +
          (on ? " checked" : "") + "><span>" + esc(r.name) + '</span></label><button class="ghost ubah" data-ritedit="' +
          esc(r.id) + '" aria-label="Ubah ritual ' + esc(r.name) + '">Ubah</button></div>';
      });
    });
    $("#ritualList").innerHTML = html || '<p class="mut">Belum ada ritual. Tambah satu yang paling kecil.</p>';
    $("#ritualList").classList.toggle("dim", heavy);
    $("#ritHint").textContent = heavy
      ? "Hari berat: ritual menunggu dulu, tidak apa-apa."
      : "Pagi dan malam, pilih yang benar-benar kamu lakukan.";
  }

  let editingRitual = null;

  function ritualPart() {
    const b = $("#ritPart button[aria-pressed=true]");
    return b ? b.dataset.part : "pagi";
  }

  function setRitPart(part) {
    $$("#ritPart button").forEach(function (b) {
      b.setAttribute("aria-pressed", b.dataset.part === part ? "true" : "false");
    });
  }

  function openRitual(id) {
    editingRitual = id || null;
    const r = id ? S.rituals.filter(function (x) { return x.id === id; })[0] : null;
    $("#ritEditorH").textContent = r ? "Ubah ritual" : "Ritual baru";
    $("#ritName").value = r ? r.name : "";
    $("#ritDelete").hidden = !r;
    setRitPart(r ? r.part : "pagi");
    $("#ritEditor").hidden = false;
    setTimeout(function () { $("#ritName").focus(); }, 60);
  }

  function closeRitual() {
    $("#ritEditor").hidden = true;
    editingRitual = null;
  }

  function ideList() {
    $("#ideCount").textContent = S.ide.length + "/" + L.IDE_MAX;
    const box = $("#ideList");
    if (!S.ide.length) {
      box.innerHTML = '<li><span class="mut">Belum ada ide. Tulis yang barusan lewat.</span></li>';
      return;
    }
    box.innerHTML = S.ide.slice().reverse().map(function (x) {
      return '<li><time>' + fmtShort(x.at) + '</time><span class="w">' + esc(x.text) + '</span><span class="row actions">' +
        '<button class="ghost small" data-ideok="' + esc(x.id) + '">Beres</button>' +
        '<button class="ghost small" data-ideniat="' + esc(x.id) + '">Jadi niat</button>' +
        '<button class="ghost small" data-iderm="' + esc(x.id) + '" aria-label="Hapus ide">Hapus</button></span></li>';
    }).join("");
  }

  function niatList() {
    $("#niatCount").textContent = S.niat.length ? String(S.niat.length) : "";
    const box = $("#niatList");
    if (!S.niat.length) {
      box.innerHTML = '<li><span class="mut">Belum ada niat. Contoh: masak nasi jam 17:30.</span></li>';
      return;
    }
    box.innerHTML = S.niat.map(function (x) {
      const status = x.done ? " · sudah bunyi" : x.repeat ? " · tiap hari" : "";
      return '<li><time>' + x.time + '</time><span class="w">' + esc(x.text) + status +
        '</span><span class="row actions"><button class="ghost small" data-niatrm="' + esc(x.id) +
        '" aria-label="Hapus pengingat">Hapus</button></span></li>';
    }).join("");
  }

  function home() {
    const d = day();
    const heavy = L.isHeavy(d);
    $("#greet").textContent = greeting();
    renderOrb();
    if (!drafts.win && document.activeElement !== $("#win")) $("#win").value = d.win;
    $$("#moods .chip").forEach(function (c) {
      c.setAttribute("aria-pressed", c.dataset.m === d.mood ? "true" : "false");
    });
    $$("[data-meal]").forEach(function (c) { c.checked = !!d.meals[Number(c.dataset.meal)]; });
    $$("[data-t]").forEach(function (t) { t.textContent = S.set.t[Number(t.dataset.t)]; });
    $("#wTxt").textContent = d.water + " dari " + S.set.w + " gelas";
    renderGlasses(d);
    ritualList();
    ideList();
    niatList();
    document.body.classList.toggle("heavy", heavy);
    const note = $("#heavyNote");
    if (heavy) {
      const last = lastWin();
      note.hidden = false;
      note.textContent = "Hari berat? Cukup win, makan, dan air. Ritual dan niat menunggu." + (last ? " Kamu pernah: " + last : "");
    } else {
      note.hidden = true;
    }
  }

  function jurnal() {
    const j = readDay(T).j || {};
    ["a", "b", "c"].forEach(function (k, i) {
      const el = $("#j" + (i + 1));
      if (!drafts["j" + i] && document.activeElement !== el) el.value = j[k] || "";
    });
    const keys = Object.keys(S.days)
      .filter(function (k) { return k !== T && S.days[k] && S.days[k].j; })
      .sort()
      .reverse()
      .slice(0, 10);
    $("#hist").innerHTML = keys.length
      ? keys.map(function (k) {
          const jj = S.days[k].j;
          const body = [jj.a, jj.b, jj.c].filter(Boolean).map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("");
          return '<div class="hist"><time>' + fmtDay(k) + "</time>" + body + "</div>";
        }).join("")
      : '<p class="mut">Belum ada jurnal sebelumnya. Tulis yang pertama malam ini, cukup tiga kalimat.</p>';
  }

  function ingat() {
    S.set.t.forEach(function (t, i) { $("#s" + i).value = t; });
    $("#sw").value = S.set.w;
    $("#nama").value = S.set.nama;
    nstate();
    buzzLabel();
    backupNote();
  }

  function ringkas() {
    const sum = L.summarize(S, T);
    const any = sum.done > 0;
    $("#sumLine").textContent = any
      ? "Tanpa skor, tanpa streak yang hangus. Ini hitungan jujurnya."
      : "Belum ada catatan minggu ini. Mulai dari satu win kecil hari ini.";
    const items = [
      [sum.win, "win kecil"],
      [sum.journal, "jurnal"],
      [sum.water, "gelas air"],
      [sum.ritual, "ritual beres"],
      [L.minutes(sum.calmSec), "menit bengong"],
      [L.minutes(sum.focusSec), "menit fokus"]
    ];
    $("#stats").innerHTML = items.map(function (it) {
      return '<div><div class="num">' + it[0] + "</div><span>" + it[1] + "</span></div>";
    }).join("");
    $$("#stats .num").forEach(function (el) {
      const v = Number(el.textContent);
      el.dataset.v = "0";
      tween(el, v, 900);
    });
    const maxW = Math.max(S.set.w, 1);
    $("#bars").setAttribute("aria-label", "Air putih 7 hari: " + sum.days.map(function (x) {
      return fmtDay(x.key) + " " + x.day.water + " gelas";
    }).join(", "));
    $("#bars").innerHTML = sum.days.map(function (x, i) {
      const h = x.day.water ? Math.max(5, Math.min(100, x.day.water / maxW * 100)) : 0;
      return '<div class="b"><em>' + x.day.water + '</em><i class="' + (x.day.water >= S.set.w ? "hit" : "") +
        '" style="--k:' + i + ";height:" + h + '%"></i><time>' +
        new Date(x.key + "T00:00:00").toLocaleDateString("id-ID", { weekday: "short" }) + "</time></div>";
    }).join("");
    const hc = L.heat(S, T, 28);
    $("#heat").innerHTML = hc.map(function (c) {
      const lvl = c.done === 0 ? 0 : Math.min(4, Math.ceil(c.ratio * 4));
      return '<i class="l' + lvl + '" title="' + fmtDay(c.key) + ": " + c.done + " dari " + c.total + '"></i>';
    }).join("");
    $("#heat").setAttribute("aria-label", "Peta 28 hari: " + hc.map(function (c) {
      return fmtDay(c.key) + " " + c.done + " dari " + c.total;
    }).join(", "));
    $("#wk").innerHTML = sum.days.slice().reverse().map(function (x) {
      const flags = L.ringFlags(S, x.day);
      return '<li><time>' + new Date(x.key + "T00:00:00").toLocaleDateString("id-ID", { weekday: "short" }) +
        '</time><span class="w">' + (x.day.win ? esc(x.day.win) : '<span class="mut">Belum ada catatan</span>') +
        '</span><span class="pips" aria-label="' + x.done + " dari " + x.total + '">' +
        flags.map(function (f) { return '<i class="' + (f ? "on" : "") + '"></i>'; }).join("") + "</span></li>";
    }).join("");
  }

  const views = { home: home, jurnal: jurnal, bengong: function () {}, ingat: ingat, ringkas: ringkas };

  function go(tab) {
    $$("main > section").forEach(function (s) { s.hidden = s.id !== tab; });
    $$("[data-tab]").forEach(function (b) {
      b.setAttribute("aria-selected", b.dataset.tab === tab ? "true" : "false");
    });
    if (views[tab]) views[tab]();
    const idx = $$("[data-tab]").findIndex(function (b) { return b.dataset.tab === tab; });
    $("#ind").style.transform = "translateX(" + idx * 100 + "%)";
    window.scrollTo({ top: 0, behavior: RM ? "auto" : "smooth" });
    $$("#" + tab + " > *").forEach(function (c, i) { c.style.setProperty("--i", String(i)); });
  }

  function refreshDay() {
    const k = L.todayKey();
    if (k === T) return;
    T = k;
    home();
    jurnal();
  }

  function closeWelcome() {
    S.set.seen = true;
    save();
    $("#welcome").hidden = true;
  }

  const OS = window.NotifikasiAndroid || null;
  const JADWAL = window.JadwalMakan || null;

  function kabar(judul, isi) {
    if (OS) return;
    if ("Notification" in window && Notification.permission === "granted") {
      try { new Notification(judul, { body: isi }); } catch (e) {}
    }
  }

  function daftarJadwal() {
    if (!JADWAL || !JADWAL.simpan) return;
    try { JADWAL.simpan(S.set.t[0], S.set.t[1], S.set.t[2]); } catch (e) {}
  }

  function nstate() {
    if (OS) {
      let izin = "";
      try { izin = OS.izinNotifikasi(); } catch (e) {}
      const on = izin === "granted";
      $("#nState").textContent = on
        ? "Pengingat menyala. HP mengingatkan di jam makan, walau Sepersen ditutup."
        : "Pengingat mati. Ketuk Nyalakan pengingat, lalu izinkan notifikasi Sepersen.";
      $("#wNotifSt").textContent = "Status: " + (on ? "menyala" : "mati");
      return;
    }
    const p = "Notification" in window ? Notification.permission : "none";
    const on = S.set.notif && p === "granted";
    $("#nState").textContent = p === "none"
      ? "Pengingat bunyi di aplikasi saat Sepersen terbuka."
      : "Pengingat " + (p === "denied"
          ? "diblokir. Izinkan lewat pengaturan browser."
          : on ? "menyala. Bunyi saat Sepersen terbuka." : "mati. Nyalakan agar HP mengingatkan di jam makan.");
    $("#wNotifSt").textContent = "Status: " + (p === "denied" ? "ditolak" : on ? "menyala" : "mati");
  }

  async function reqNotif() {
    if (OS) {
      try { OS.mintaIzin(); } catch (e) {}
      S.set.notif = true;
      save();
      nstate();
      toast("Izinkan notifikasi Sepersen.");
      return;
    }
    if (!("Notification" in window)) { nstate(); return; }
    const p = await Notification.requestPermission();
    S.set.notif = p === "granted";
    save();
    nstate();
  }

  function buzzLabel() {
    const b = $("#buzzToggle");
    b.textContent = "Getar: " + (S.set.buzz ? "menyala" : "mati");
    b.setAttribute("aria-pressed", S.set.buzz ? "true" : "false");
  }

  function backupNote() {
    $("#backupNote").textContent = S.set.lastExport
      ? "Cadangan terakhir: " + new Date(S.set.lastExport).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
      : "Belum pernah ekspor.";
  }

  function simpanTeks(nama, teks, mime) {
    try {
      if (window.UnduhAndroid && window.UnduhAndroid.simpan) {
        window.UnduhAndroid.simpan(nama, btoa(unescape(encodeURIComponent(teks))), mime);
        toast("Cadangan disimpan ke Unduhan.");
        return true;
      }
    } catch (e) {}
    try {
      const b = new Blob([teks], { type: mime });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = nama;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      toast("Cadangan terunduh.");
      return true;
    } catch (e) {
      return false;
    }
  }

  const M = {
    bengong: { m: 10, k: "calmSec", t: "Bengong 10 menit", go: "Mulai bengong", d: "Duduk diam, tatap tembok, tidak perlu melakukan apa pun.", ok: "Selesai. Sepuluh menit tanpa layar, itu sudah cukup." },
    fokus: { m: 15, k: "focusSec", t: "Fokus 15 menit", go: "Mulai fokus", d: "Satu tugas saja. Notifikasi dimatikan, sisanya menunggu.", ok: "Selesai. Lima belas menit fokus, istirahat sebentar ya." },
    rem: { m: 10, k: "restSec", t: "Rem 10 menit", go: "Mulai rem", d: "Berhenti sebentar: berdiri, minum, lihat yang jauh.", ok: "Selesai. Badanmu bilang terima kasih." }
  };

  let mode = "bengong";
  let TOTAL = 600;
  let remaining = 600;
  let endsAt = 0;
  let iv = 0;
  const CR = 2 * Math.PI * 100;

  function paintTimer() {
    const s = Math.max(0, Math.ceil(remaining));
    $("#tShow").textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
    $("#pr").style.strokeDashoffset = String(CR * (1 - remaining / TOTAL));
  }

  function timerUI(running) {
    $("#timer").classList.toggle("run", running);
    $("#tStart").hidden = running;
    $("#tPause").hidden = !running;
    $("#tEnd").hidden = !(running || remaining < TOTAL);
  }

  function stopTick() {
    clearInterval(iv);
    iv = 0;
  }

  function persistTimer() {
    S.timer = {
      mode: mode,
      running: !!iv,
      endsAt: iv ? endsAt : 0,
      remaining: Math.ceil(remaining),
      total: TOTAL
    };
    save();
  }

  function modeUI() {
    $("#tTitle").textContent = M[mode].t;
    $("#tDesc").textContent = M[mode].d;
    $("#tStart").textContent = M[mode].go;
    $$("#modes button").forEach(function (b) {
      b.setAttribute("aria-pressed", b.dataset.mode === mode ? "true" : "false");
    });
  }

  function setMode(m) {
    stopTick();
    mode = m;
    TOTAL = M[m].m * 60;
    remaining = TOTAL;
    endsAt = 0;
    $("#tMsg").textContent = "";
    modeUI();
    paintTimer();
    timerUI(false);
    persistTimer();
  }

  function tick() {
    remaining = Math.max(0, (endsAt - Date.now()) / 1000);
    if (remaining <= 0) {
      remaining = 0;
      finishTimer(true);
      return;
    }
    paintTimer();
  }

  function startTimer() {
    if (remaining <= 0) remaining = TOTAL;
    endsAt = Date.now() + remaining * 1000;
    stopTick();
    iv = setInterval(tick, 250);
    tick();
    timerUI(true);
    persistTimer();
  }

  function pauseTimer() {
    remaining = Math.max(0, (endsAt - Date.now()) / 1000);
    stopTick();
    timerUI(false);
    $("#tStart").textContent = "Lanjut";
    paintTimer();
    persistTimer();
  }

  function finishTimer(full) {
    stopTick();
    const spent = full ? TOTAL : Math.max(0, Math.round(TOTAL - remaining));
    day()[M[mode].k] += spent;
    save();
    remaining = TOTAL;
    paintTimer();
    timerUI(false);
    $("#tStart").textContent = M[mode].go;
    $("#tMsg").textContent = full ? M[mode].ok : "Selesai lebih awal. Tidak apa-apa, tetap dihitung.";
    if (full) buzz([200, 100, 200]);
    persistTimer();
  }

  function restoreTimer() {
    const t = S.timer;
    if (!t) { setMode("bengong"); return; }
    mode = t.mode;
    TOTAL = t.total;
    remaining = t.remaining;
    modeUI();
    if (t.running && t.endsAt > Date.now()) {
      endsAt = t.endsAt;
      remaining = (endsAt - Date.now()) / 1000;
      iv = setInterval(tick, 250);
      timerUI(true);
      paintTimer();
    } else if (t.running) {
      day()[M[mode].k] += t.remaining;
      save();
      remaining = TOTAL;
      paintTimer();
      timerUI(false);
      $("#tMsg").textContent = "Timer yang tadi sudah selesai. Dihitung ya.";
      persistTimer();
    } else {
      paintTimer();
      timerUI(false);
      if (remaining < TOTAL) $("#tStart").textContent = "Lanjut";
    }
  }

  function niatDaftar(item) {
    try {
      const j = window.JadwalNiat;
      if (j && j.simpan) j.simpan(item.id, item.text, item.time, !!item.repeat);
    } catch (e) {}
  }

  function niatHapus(item) {
    try {
      const j = window.JadwalNiat;
      if (j && j.hapus) j.hapus(item.id);
    } catch (e) {}
  }

  function checkMeals() {
    const d = day();
    const now = new Date();
    const hm = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
    let changed = false;
    S.set.t.forEach(function (t, i) {
      const key = i + "@" + hm;
      if (t !== hm || d.mealFired.indexOf(key) !== -1) return;
      d.mealFired.push(key);
      changed = true;
      const m = ["sarapan", "makan siang", "makan malam"][i];
      toast("Waktunya " + m + ".");
      kabar("Sepersen", "Waktunya " + m + ".");
    });
    if (changed) save();
  }

  function checkNiat() {
    const d = day();
    const now = new Date();
    const hm = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
    let changed = false;
    S.niat.forEach(function (x) {
      if (x.time !== hm || x.done || d.niatFired.indexOf(x.id) !== -1) return;
      d.niatFired.push(x.id);
      if (!x.repeat) x.done = true;
      changed = true;
      toast(x.text);
      buzz([60, 60, 60]);
      kabar("Sepersen · niat", x.text);
    });
    if (changed) { save(); niatList(); }
  }

  $("#winSave").onclick = function () {
    const v = $("#win").value.trim();
    if (!v) { toast("Tulis dulu satu hal kecilnya."); return; }
    drafts.win = false;
    day().win = v.slice(0, 140);
    save();
    home();
    flash("#winOk");
    toast("Win tersimpan.");
  };

  $("#moods").onclick = function (e) {
    const b = e.target.closest(".chip");
    if (!b) return;
    const d = day();
    d.mood = d.mood === b.dataset.m ? "" : b.dataset.m;
    save();
    home();
  };

  $$("[data-meal]").forEach(function (c) {
    c.onchange = function () {
      day().meals[Number(c.dataset.meal)] = c.checked ? 1 : 0;
      save();
      renderOrb();
    };
  });

  $("#glasses").onclick = function (e) {
    const b = e.target.closest(".g");
    if (!b) return;
    const d = day();
    const i = Number(b.dataset.g);
    const before = d.water;
    d.water = d.water === i + 1 ? i : i + 1;
    save();
    home();
    if (before < S.set.w && d.water >= S.set.w) {
      buzz([40, 60, 40]);
      toast("Target air hari ini tercapai.");
    }
  };

  $$("[data-go]").forEach(function (b) {
    b.onclick = function () {
      const g = b.dataset.go;
      go(g === "fokus" ? "bengong" : g);
      if (g === "fokus") setMode("fokus");
    };
  });

  $("#ritAdd").onclick = function () { openRitual(null); };

  $("#ritPart").onclick = function (e) {
    const b = e.target.closest("button[data-part]");
    if (b) setRitPart(b.dataset.part);
  };

  $("#ritCancel").onclick = closeRitual;

  $("#ritEditor").addEventListener("click", function (e) {
    if (e.target === $("#ritEditor")) closeRitual();
  });

  $("#ritSave").onclick = function () {
    const name = $("#ritName").value.trim().slice(0, 40);
    if (!name) { toast("Kasih nama dulu ritualnya."); return; }
    const wasEdit = !!editingRitual;
    if (editingRitual) {
      const r = S.rituals.filter(function (x) { return x.id === editingRitual; })[0];
      if (r) { r.name = name; r.part = ritualPart(); }
    } else {
      if (S.rituals.length >= L.RITUAL_MAX) { toast("Maksimal " + L.RITUAL_MAX + " ritual."); return; }
      S.rituals.push({ id: "r" + Date.now().toString(36), name: name, part: ritualPart() });
    }
    save();
    closeRitual();
    home();
    toast(wasEdit ? "Ritual diubah." : "Ritual ditambah.");
  };

  $("#ritDelete").onclick = function () {
    const id = editingRitual;
    if (!id) return;
    if (!window.confirm("Hapus ritual ini? Centang ritualnya ikut terhapus.")) return;
    S.rituals = S.rituals.filter(function (x) { return x.id !== id; });
    Object.keys(S.days).forEach(function (k) {
      if (S.days[k] && S.days[k].checks) delete S.days[k].checks[id];
    });
    save();
    closeRitual();
    home();
    toast("Ritual dihapus.");
  };

  $("#ritualList").addEventListener("change", function (e) {
    const cb = e.target.closest("[data-rit]");
    if (!cb) return;
    const d = day();
    if (cb.checked) d.checks[cb.dataset.rit] = 1;
    else delete d.checks[cb.dataset.rit];
    save();
    renderOrb();
  });

  $("#ritualList").addEventListener("click", function (e) {
    const b = e.target.closest("[data-ritedit]");
    if (b) openRitual(b.dataset.ritedit);
  });

  $("#ideSave").onclick = function () {
    const v = $("#ide").value.trim();
    if (!v) { toast("Tulis dulu idenya satu baris."); return; }
    S.ide.push({ id: "i" + Date.now().toString(36), text: v.slice(0, 140), at: Date.now() });
    if (S.ide.length > L.IDE_MAX) S.ide = S.ide.slice(-L.IDE_MAX);
    save();
    $("#ide").value = "";
    ideList();
    toast("Ide tersimpan.");
  };

  $("#ideList").onclick = function (e) {
    const ok = e.target.closest("[data-ideok]");
    const ni = e.target.closest("[data-ideniat]");
    const rm = e.target.closest("[data-iderm]");
    if (ok) {
      const id = ok.dataset.ideok;
      const item = S.ide.filter(function (x) { return x.id === id; })[0];
      if (!item) return;
      const d = day();
      let msg = "Win hari ini sudah ada, ide dihapus.";
      if (!d.win) { d.win = item.text; msg = "Pindah jadi win hari ini."; }
      S.ide = S.ide.filter(function (x) { return x.id !== id; });
      save();
      home();
      toast(msg);
    }
    if (ni) {
      const item = S.ide.filter(function (x) { return x.id === ni.dataset.ideniat; })[0];
      if (!item) return;
      $("#niatApa").value = item.text;
      $("#niatJam").focus();
      $("#niatApa").scrollIntoView({ block: "center", behavior: RM ? "auto" : "smooth" });
      toast("Isi jamnya, lalu Pasang pengingat.");
    }
    if (rm) {
      S.ide = S.ide.filter(function (x) { return x.id !== rm.dataset.iderm; });
      save();
      ideList();
    }
  };

  let niatRepeat = false;

  $("#niatUlang").onclick = function () {
    niatRepeat = !niatRepeat;
    $("#niatUlang").textContent = niatRepeat ? "Tiap hari" : "Sekali saja";
    $("#niatUlang").setAttribute("aria-pressed", niatRepeat ? "true" : "false");
  };

  $("#niatSave").onclick = function () {
    const text = $("#niatApa").value.trim().slice(0, 140);
    const time = $("#niatJam").value;
    if (!text) { toast("Tulis dulu maunya apa."); return; }
    if (!L.isTime(time)) { toast("Atur dulu jam berapa."); return; }
    const item = { id: "n" + Date.now().toString(36), text: text, time: time, repeat: niatRepeat, done: false };
    S.niat.push(item);
    save();
    niatDaftar(item);
    $("#niatApa").value = "";
    flash("#niatOk");
    niatList();
    toast("Pengingat niat terpasang.");
  };

  $("#niatList").onclick = function (e) {
    const b = e.target.closest("[data-niatrm]");
    if (!b) return;
    const id = b.dataset.niatrm;
    const item = S.niat.filter(function (x) { return x.id === id; })[0];
    if (item) niatHapus(item);
    S.niat = S.niat.filter(function (x) { return x.id !== id; });
    save();
    niatList();
  };

  $("#jSave").onclick = function () {
    const j = { a: $("#j1").value.trim(), b: $("#j2").value.trim(), c: $("#j3").value.trim() };
    if (!j.a && !j.b && !j.c) { toast("Isi minimal satu kalimat dulu."); return; }
    const d = day();
    drafts.j0 = drafts.j1 = drafts.j2 = false;
    d.j = j;
    const jr = S.rituals.filter(function (r) { return /jurnal/i.test(r.name); })[0];
    if (jr) d.checks[jr.id] = 1;
    save();
    flash("#jOk");
    buzz([60, 40, 60]);
    drafts.j0 = drafts.j1 = drafts.j2 = false;
    jurnal();
    renderOrb();
    toast("Jurnal tersimpan.");
  };

  $("#modes").onclick = function (e) {
    const b = e.target.closest("button[data-mode]");
    if (b && b.dataset.mode !== mode) setMode(b.dataset.mode);
  };

  $("#tStart").onclick = startTimer;
  $("#tPause").onclick = pauseTimer;
  $("#tEnd").onclick = function () { finishTimer(false); };

  $("#notif").onclick = reqNotif;
  $("#wNotif").onclick = reqNotif;

  $("#wBuzz").onclick = function () {
    if (navigator.vibrate) {
      S.set.buzz = true;
      save();
      navigator.vibrate(60);
      $("#wBuzzSt").textContent = "Status: menyala";
      buzzLabel();
    } else {
      $("#wBuzzSt").textContent = "Status: perangkat tidak mendukung";
    }
  };

  $("#buzzToggle").onclick = function () {
    S.set.buzz = !S.set.buzz;
    save();
    buzzLabel();
    if (S.set.buzz) buzz(60);
    toast(S.set.buzz ? "Getar menyala." : "Getar mati.");
  };

  $("#sSave").onclick = function () {
    S.set.t = [0, 1, 2].map(function (i) {
      const v = $("#s" + i).value;
      return L.isTime(v) ? v : S.set.t[i];
    });
    S.set.w = L.clampInt($("#sw").value, 1, 20, 8);
    S.set.nama = $("#nama").value.trim().slice(0, 24);
    save();
    daftarJadwal();
    home();
    toast("Pengaturan tersimpan.");
  };

  $("#ekspor").onclick = function () {
    const before = S.set.lastExport;
    S.set.lastExport = Date.now();
    if (simpanTeks("sepersen-" + T + ".json", JSON.stringify(S, null, 2), "application/json")) {
      save();
      backupNote();
    } else {
      S.set.lastExport = before;
      toast("Gagal membuat cadangan.");
    }
  };

  $("#imporBtn").onclick = function () { $("#imporFile").click(); };

  $("#imporFile").onchange = function () {
    const f = this.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = function () {
      try {
        S = L.sanitizeImport(JSON.parse(String(r.result)));
        save();
        stopTick();
        S.timer = null;
        restoreTimer();
        S.niat.forEach(niatDaftar);
        daftarJadwal();
        home();
        jurnal();
        ingat();
        ringkas();
        toast("Data dipulihkan dari cadangan.");
      } catch (err) {
        toast("Berkas cadangan tidak dikenali.");
      }
      $("#imporFile").value = "";
    };
    r.readAsText(f);
  };

  $("#wStart").onclick = closeWelcome;
  $("#wLater").onclick = closeWelcome;

  $$("[data-tab]").forEach(function (b) {
    b.onclick = function () { go(b.dataset.tab); };
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!$("#ritEditor").hidden) closeRitual();
    else if (!$("#welcome").hidden) closeWelcome();
  });

  window.kembali = function () {
    if (!$("#ritEditor").hidden) { closeRitual(); return true; }
    if (!$("#welcome").hidden) { closeWelcome(); return true; }
    const aktif = $$("main > section").filter(function (s) { return !s.hidden; })[0];
    if (aktif && aktif.id !== "home") { go("home"); return true; }
    return false;
  };

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) return;
    refreshDay();
    nstate();
    if (iv) tick();
  });

  window.addEventListener("pagehide", save);

  if (navigator.storage && navigator.storage.persist) {
    try { navigator.storage.persist(); } catch (e) {}
  }

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }

  renderMoods();
  $$("#home > *").forEach(function (c, i) { c.style.setProperty("--i", String(i)); });
  home();
  jurnal();
  restoreTimer();
  ingat();
  ringkas();
  buzzLabel();
  nstate();
  daftarJadwal();
  setInterval(daftarJadwal, 6e5);
  setInterval(function () { checkNiat(); checkMeals(); refreshDay(); }, 20000);
  if (!S.set.seen) {
    $("#welcome").hidden = false;
    $("#wStart").focus();
  }
})();
