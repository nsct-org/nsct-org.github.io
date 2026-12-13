/* ปฏิทิน NSCT — a wall calendar whose pages flip over the rings (Oct 2026 – Dec 2027), with two calendars:
   "work" (appointments, the EVENTS list below) and "clips" (every clip the channel published, read from videos.js,
   which the site's GitHub Action refreshes every 3 hours).
   Appointments are edited in NSCT Studio (ปฏิทิน tab) and read from its public endpoint; EVENTS below is only the
   fallback shown if Studio cannot be reached. Dates are Gregorian ISO (2026-12-12 = 12 ธ.ค. 2569).
   kind: "politics" | "school" | "holiday" | "trip". end: last day (inclusive) for multi-day events. */
(() => {
  let EVENTS = [
    { start: "2026-12-12", time: "15:00–17:00", title: "งานคุณเท้ง พรรคประชาชน", kind: "politics" },
    { start: "2026-12-13", time: "ทั้งวัน", title: "แข่งงานศิลปหัตถกรรมโรงเรียนคาทอลิก (Text Editor)", kind: "school" },
    { start: "2026-12-24", time: "", title: "เริ่มปิดเทอมคริสต์มาส-ปีใหม่", kind: "holiday" },
    { start: "2027-04-28", end: "2027-04-30", time: "", title: "เที่ยวปราณบุรี", kind: "trip" },
  ];
  const FIRST = { y: 2026, m: 9 };   // October 2026 (month index 0-11)
  const LAST = { y: 2027, m: 11 };   // December 2027
  const OPEN_DAY = "2026-10-14";     // the channel's first day
  const KIND = { politics: "การเมือง", school: "โรงเรียน", holiday: "ปิดเทอม/วันหยุด", trip: "เที่ยว", full: "คลิปเต็ม", short: "Shorts" };
  const MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
  const SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  const EN = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
  const DAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

  const root = document.getElementById("cal");
  if (!root) return;
  const pad = n => String(n).padStart(2, "0");
  const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  const parse = s => { const [y, m, d] = s.split("-").map(Number); return { y, m: m - 1, d }; };
  const thai = s => { const p = parse(s); return `${p.d} ${SHORT[p.m]} ${p.y + 543}`; };
  const idx = (y, m) => y * 12 + m;
  const LO = idx(FIRST.y, FIRST.m), HI = idx(LAST.y, LAST.m);
  const now = new Date();
  const todayIso = iso(now.getFullYear(), now.getMonth(), now.getDate());
  // Bangkok calendar date of a UTC timestamp
  const bkk = ts => { const t = new Date(new Date(ts).getTime() + 7 * 3600e3); return iso(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()); };
  const bkkTime = ts => { const t = new Date(new Date(ts).getTime() + 7 * 3600e3); return `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`; };

  // ---- the two calendars: day -> [item, position]
  const STUDIO = "https://nsct-studio.nsct-org.workers.dev/api/public/calendar";
  const IMG = ref => ref.startsWith("img:") ? `https://nsct-studio.nsct-org.workers.dev/api/public/img/${ref.slice(4)}` : ref;

  // the big card: an appointment's pictures, text and link (added in NSCT Studio)
  const card = document.createElement("dialog");
  card.className = "cal-card";
  document.body.append(card);
  card.addEventListener("click", e => { if (e.target === card) card.close(); });
  function openCard(ev) {
    card.replaceChildren();
    const box = document.createElement("div");
    box.className = `cal-card-box k-${ev.kind}${ev.important ? " important" : ""}`;
    const x = Object.assign(document.createElement("button"), { type: "button", className: "cal-card-x", textContent: "✕" });
    x.setAttribute("aria-label", "ปิด");
    x.addEventListener("click", () => card.close());
    const kind = Object.assign(document.createElement("span"), { className: "cal-card-kind", textContent: KIND[ev.kind] || "" });
    const h = Object.assign(document.createElement("h2"), { textContent: ev.title });
    const when = Object.assign(document.createElement("p"), { className: "cal-card-when",
      textContent: (ev.end ? `${thai(ev.start)} – ${thai(ev.end)}` : thai(ev.start)) + (ev.time ? ` · ${ev.time}` : "") });
    box.append(x, kind, h, when);
    const imgs = ev.images || [];
    if (imgs.length) {
      const big = Object.assign(document.createElement("img"), { className: "cal-card-img", src: IMG(imgs[0]), alt: ev.title, loading: "lazy" });
      box.append(big);
      if (imgs.length > 1) {
        const strip = document.createElement("div");
        strip.className = "cal-card-strip";
        imgs.forEach((r, i) => {
          const b = document.createElement("button");
          b.type = "button";
          b.setAttribute("aria-label", `รูปที่ ${i + 1}`);
          b.append(Object.assign(document.createElement("img"), { src: IMG(r), alt: "", loading: "lazy" }));
          b.addEventListener("click", () => { big.src = IMG(r); });
          strip.append(b);
        });
        box.append(strip);
      }
    }
    if (ev.details) {
      const p = document.createElement("div");
      p.className = "cal-card-text";
      // plain text with line breaks; web addresses become links (no HTML from the data)
      ev.details.split(/(https:\/\/[^\s]+)/).forEach(part => {
        if (/^https:\/\//.test(part)) p.append(Object.assign(document.createElement("a"), { href: part, textContent: part, target: "_blank", rel: "noopener" }));
        else p.append(document.createTextNode(part));
      });
      box.append(p);
    }
    if (ev.link) box.append(Object.assign(document.createElement("a"), { className: "cal-card-link", href: ev.link, target: "_blank", rel: "noopener", textContent: "เปิดลิงก์ ↗" }));
    card.append(box);
    card.showModal();
  }
  let work = {};
  const buildWork = () => { work = {}; EVENTS.forEach(ev => {
    const a = parse(ev.start), b = parse(ev.end || ev.start);
    for (let t = new Date(a.y, a.m, a.d); t <= new Date(b.y, b.m, b.d); t.setDate(t.getDate() + 1)) {
      const k = iso(t.getFullYear(), t.getMonth(), t.getDate());
      const pos = ev.end ? (k === ev.start ? "first" : k === ev.end ? "last" : "mid") : "one";
      (work[k] = work[k] || []).push([ev, pos]);
    }
  }); DATA.work = work; };
  const clips = {};
  (window.NSCT_VIDEOS || []).forEach(v => {
    const k = bkk(v.published);
    const item = { title: v.title, kind: v.short ? "short" : "full", time: bkkTime(v.published), id: v.id, short: v.short, views: v.views };
    (clips[k] = clips[k] || []).push([item, "one"]);
  });
  Object.values(clips).forEach(list => list.sort((a, b) => a[0].time.localeCompare(b[0].time)));
  const DATA = { work, clips };
  buildWork();

  let mode = "work";
  try { if (localStorage.getItem("nsct-cal-mode") === "clips") mode = "clips"; } catch (e) { /* storage off */ }
  if (location.hash === "#clips") mode = "clips";
  if (location.hash === "#work") mode = "work";

  let cur = Math.min(Math.max(idx(now.getFullYear(), now.getMonth()), LO), HI);
  let picked = null;
  let busy = false;

  const stack = root.querySelector(".cal-stack");
  const prev = root.querySelector(".cal-prev");
  const next = root.querySelector(".cal-next");
  const todayBtn = root.querySelector(".cal-today");
  const jump = root.querySelector(".cal-jump");
  const detail = document.getElementById("cal-detail");
  const up = document.getElementById("cal-upcoming");
  const upTitle = document.getElementById("cal-upcoming-title");
  const tabs = [...document.querySelectorAll(".cal-tab")];
  const legends = [...document.querySelectorAll(".cal-legend")];

  for (let i = LO; i <= HI; i++) {
    const o = document.createElement("option");
    o.value = i;
    o.textContent = `${MONTHS[i % 12]} ${Math.floor(i / 12) + 543}`;
    jump.append(o);
  }

  function chipText(item, pos) {
    if (pos === "mid" || pos === "last") return " ";
    if (mode === "clips") return item.title;
    return (item.time && item.time !== "ทั้งวัน" ? item.time.split("–")[0] + " " : "") + item.title;
  }

  function page(i) {
    const y = Math.floor(i / 12), m = i % 12;
    const byDay = DATA[mode];
    const pg = document.createElement("div");
    pg.className = "cal-page mode-" + mode;
    const head = document.createElement("div");
    head.className = "cal-head";
    head.innerHTML = `<span class="cal-en"></span><b class="cal-month"></b><span class="cal-year"></span>`;
    head.querySelector(".cal-en").textContent = (mode === "clips" ? "UPLOADS · " : "") + EN[m];
    head.querySelector(".cal-month").textContent = MONTHS[m];
    let n = 0;
    Object.keys(byDay).forEach(k => { const p = parse(k); if (p.y === y && p.m === m) n += byDay[k].length; });
    head.querySelector(".cal-year").textContent = `พ.ศ. ${y + 543}` + (mode === "clips" ? ` · ${n} คลิป` : "");
    pg.append(head);
    const grid = document.createElement("div");
    grid.className = "cal-grid";
    DAYS.forEach((d, j) => grid.append(Object.assign(document.createElement("div"), { className: "cal-dow" + (j === 0 || j === 6 ? " we" : ""), textContent: d })));
    const lead = new Date(y, m, 1).getDay();
    const days = new Date(y, m + 1, 0).getDate();
    for (let j = 0; j < lead; j++) grid.append(Object.assign(document.createElement("div"), { className: "cal-cell out" }));
    for (let d = 1; d <= days; d++) {
      const k = iso(y, m, d);
      const evs = byDay[k] || [];
      const col = (lead + d - 1) % 7;
      const cell = document.createElement(evs.length ? "button" : "div");
      cell.className = "cal-cell" + (k === todayIso ? " today" : "") + (k === picked ? " picked" : "") + (evs.some(([e]) => e.important) ? " important" : "") +
        (evs.length ? " has" : "") + (k < OPEN_DAY ? " before" : "") + (k < todayIso ? " past" : "") + (col === 0 || col === 6 ? " we" : "");
      if (evs.length) {
        cell.type = "button";
        cell.dataset.day = k;
        cell.setAttribute("aria-label", `${thai(k)}: ${evs.map(([e]) => e.title).join(", ")}`);
      }
      cell.append(Object.assign(document.createElement("span"), { className: "cal-num", textContent: d }));
      if (k === OPEN_DAY) cell.append(Object.assign(document.createElement("span"), { className: "cal-open", textContent: "เปิดช่อง" }));
      if (mode === "clips" && evs.length) {
        // one count badge plus up to two titles (full films first): a busy day stays readable
        const full = evs.filter(([e]) => !e.short), sh = evs.length - full.length;
        cell.append(Object.assign(document.createElement("span"), { className: "cal-count", textContent: `${evs.length} คลิป` }));
        [...full, ...evs.filter(([e]) => e.short)].slice(0, 2).forEach(([e]) => {
          cell.append(Object.assign(document.createElement("span"), { className: `cal-chip k-${e.kind} p-one${e.scheduled ? " sched" : ""}`, textContent: e.title }));
        });
        if (sh && full.length === 0 && evs.length > 2) cell.lastChild.title = `+${evs.length - 2}`;
      } else {
        evs.forEach(([ev, pos]) => cell.append(Object.assign(document.createElement("span"), {
          className: `cal-chip k-${ev.kind} p-${pos}${(ev.details || ev.images || ev.link) && (pos === "one" || pos === "first") ? " has-more" : ""}${ev.important ? " important" : ""}`,
          textContent: chipText(ev, pos) })));
      }
      grid.append(cell);
    }
    pg.append(grid);
    return pg;
  }

  function controls() {
    jump.value = cur;
    prev.disabled = cur <= LO;
    next.disabled = cur >= HI;
  }

  // the flip always plays (the user asked for it, even where the system asks for less motion)
  function turn(to, force) {
    if (busy || (to === cur && !force) || to < LO || to > HI) return;
    const dir = force ? 1 : Math.sign(to - cur);
    const old = stack.querySelector(".cal-page.top");
    cur = to;
    controls();
    const fresh = page(cur);
    if (!old) { fresh.classList.add("top"); stack.append(fresh); return; }
    busy = true;
    if (dir > 0) {
      stack.insertBefore(fresh, old);
      fresh.classList.add("top");
      old.classList.remove("top");
      old.classList.add("flip-up");
      const done = () => { if (old.isConnected) old.remove(); busy = false; };
      old.addEventListener("animationend", done, { once: true });
      setTimeout(done, 1000);  // never stuck, even if something cancels the animation
    } else {
      fresh.classList.add("top", "flip-down");
      stack.append(fresh);
      old.classList.remove("top");
      const done = () => { if (old.isConnected) old.remove(); fresh.classList.remove("flip-down"); busy = false; };
      fresh.addEventListener("animationend", done, { once: true });
      setTimeout(done, 1000);
    }
  }

  function show(k) {
    const evs = DATA[mode][k] || [];
    detail.replaceChildren();
    const h = document.createElement("h3");
    h.textContent = thai(k) + (mode === "clips" ? ` · ${evs.length} คลิป` : "");
    detail.append(h);
    evs.forEach(([ev]) => {
      const more = mode === "work" && (ev.details || (ev.images || []).length || ev.link);
      const row = document.createElement(mode === "clips" && !ev.scheduled ? "a" : more ? "button" : "div");
      row.className = `cal-ev k-${ev.kind}${ev.scheduled ? " sched" : ""}${ev.important ? " important" : ""}`;
      row.innerHTML = `<span class="cal-ev-kind"></span><b></b><small></small>`;
      row.querySelector(".cal-ev-kind").textContent = (KIND[ev.kind] || "") + (ev.scheduled ? " · ตั้งเวลาไว้" : "");
      row.querySelector("b").textContent = ev.title;
      if (mode === "clips" && ev.scheduled) {
        row.querySelector("small").textContent = `จะลง ${ev.time} น.`;
      } else if (mode === "clips") {
        row.href = ev.short ? `https://www.youtube.com/shorts/${ev.id}` : `https://www.youtube.com/watch?v=${ev.id}`;
        row.target = "_blank";
        row.rel = "noopener";
        row.querySelector("small").textContent = `ลง ${ev.time} น. · ${Number(ev.views || 0).toLocaleString("th-TH")} วิว`;
      } else {
        row.querySelector("small").textContent = ev.end ? `${thai(ev.start)} – ${thai(ev.end)}` : (ev.time || "");
        if (more) {
          row.type = "button";
          row.classList.add("has-more");
          if ((ev.images || []).length) row.prepend(Object.assign(document.createElement("img"), { className: "cal-ev-thumb", src: IMG(ev.images[0]), alt: "", loading: "lazy" }));
          row.append(Object.assign(document.createElement("span"), { className: "cal-ev-more", textContent: "ดูรายละเอียด ›" }));
          row.addEventListener("click", () => openCard(ev));
        }
      }
      detail.append(row);
    });
    detail.hidden = false;
    stack.querySelectorAll(".cal-cell.picked").forEach(c => c.classList.remove("picked"));
    const c = stack.querySelector(`.cal-page.top [data-day="${k}"]`);
    if (c) c.classList.add("picked");
  }

  function side() {
    up.replaceChildren();
    if (mode === "clips") {
      const all = [];
      Object.entries(clips).forEach(([k, list]) => list.forEach(([e]) => all.push([k, e])));
      const soon = all.filter(([, e]) => e.scheduled).sort((a, b) => (a[0] + a[1].time).localeCompare(b[0] + b[1].time));
      upTitle.textContent = soon.length ? "คลิปที่จะลง" : "คลิปล่าสุด";
      const list = soon.length ? soon : all.sort((a, b) => (b[0] + b[1].time).localeCompare(a[0] + a[1].time));
      list.slice(0, 6).forEach(([k, e]) => up.append(upItem(k, `${thai(k)} · ${e.time} น.`, e.title, KIND[e.kind] + (e.scheduled ? " · ตั้งเวลาไว้" : ""), e.kind)));
    } else {
      upTitle.textContent = "เร็ว ๆ นี้";
      EVENTS.filter(e => (e.end || e.start) >= todayIso).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 6)
        .forEach(ev => up.append(upItem(ev.start, ev.end ? `${thai(ev.start)} – ${thai(ev.end)}` : thai(ev.start), ev.title, ev.time || KIND[ev.kind], ev.kind)));
    }
  }

  function upItem(k, when, title, sub, kind) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `cal-up k-${kind}`;
    b.innerHTML = `<time></time><b></b><small></small>`;
    b.querySelector("time").textContent = when;
    b.querySelector("b").textContent = title;
    b.querySelector("small").textContent = sub;
    b.addEventListener("click", () => {
      const p = parse(k);
      picked = k;
      const to = idx(p.y, p.m);
      if (to === cur) show(k);
      else { turn(to); setTimeout(() => show(k), 800); }
    });
    return b;
  }

  function setMode(mo) {
    if (busy) return;
    mode = mo;
    try { localStorage.setItem("nsct-cal-mode", mo); } catch (e) { /* storage off */ }
    tabs.forEach(t => t.setAttribute("aria-selected", String(t.dataset.mode === mo)));
    legends.forEach(l => { l.hidden = l.dataset.mode !== mo; });
    root.classList.toggle("is-clips", mo === "clips");
    detail.hidden = true;
    picked = null;
    side();
    turn(cur, true);  // the new calendar arrives with a page flip
  }

  stack.addEventListener("click", e => {
    const c = e.target.closest(".cal-cell.has");
    if (c) { picked = c.dataset.day; show(picked); }
  });
  tabs.forEach(t => t.addEventListener("click", () => setMode(t.dataset.mode)));
  prev.addEventListener("click", () => turn(cur - 1));
  next.addEventListener("click", () => turn(cur + 1));
  todayBtn.addEventListener("click", () => turn(Math.min(Math.max(idx(now.getFullYear(), now.getMonth()), LO), HI)));
  jump.addEventListener("change", () => turn(+jump.value));
  document.addEventListener("keydown", e => {
    if (e.target.closest("input, select, textarea")) return;
    if (e.key === "ArrowLeft") turn(cur - 1);
    if (e.key === "ArrowRight") turn(cur + 1);
  });
  let sx = null;
  stack.addEventListener("touchstart", e => { sx = e.touches[0].clientX; }, { passive: true });
  stack.addEventListener("touchend", e => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 50) turn(cur + (dx < 0 ? 1 : -1));
    sx = null;
  });

  tabs.forEach(t => t.setAttribute("aria-selected", String(t.dataset.mode === mode)));
  legends.forEach(l => { l.hidden = l.dataset.mode !== mode; });
  root.classList.toggle("is-clips", mode === "clips");
  const first = page(cur);
  first.classList.add("top");
  stack.append(first);
  controls();
  side();
  if (mode === "work" && work[todayIso]) { picked = todayIso; show(todayIso); }

  // the live list from NSCT Studio: redraw the open page in place (no flip) once it arrives
  fetch(STUDIO, { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(d => {
    if (!d || !Array.isArray(d.events)) return;
    EVENTS = d.events;
    buildWork();
    const known = new Set(Object.values(clips).flat().map(([e]) => e.id));
    (d.scheduled || []).forEach(v => {
      if (known.has(v.id)) return;
      const k = bkk(v.publish_at);
      (clips[k] = clips[k] || []).push([{ title: v.title, kind: v.short ? "short" : "full", time: bkkTime(v.publish_at), id: v.id, short: v.short, scheduled: true }, "one"]);
      clips[k].sort((a, b) => a[0].time.localeCompare(b[0].time));
    });
    const old = stack.querySelector(".cal-page.top");
    if (busy || !old) return;
    const fresh = page(cur);
    fresh.classList.add("top");
    old.replaceWith(fresh);
    side();
    if (picked && DATA[mode][picked]) show(picked); else detail.hidden = true;
  }).catch(() => { /* Studio unreachable: the built-in list stays */ });
})();
