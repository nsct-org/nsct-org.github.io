/* ปฏิทิน NSCT — a wall calendar whose pages flip over the rings (Oct 2026 – Dec 2027).
   Add an event: one line in EVENTS. Dates are Gregorian ISO (2026-12-12 = 12 ธ.ค. 2569).
   kind: "politics" | "school" | "holiday" | "trip" (chip colour). end: last day (inclusive) for multi-day events. */
(() => {
  const EVENTS = [
    { start: "2026-12-12", time: "15:00–17:00", title: "งานคุณเท้ง พรรคประชาชน", kind: "politics" },
    { start: "2026-12-13", time: "ทั้งวัน", title: "แข่งงานศิลปหัตถกรรมโรงเรียนคาทอลิก (Text Editor)", kind: "school" },
    { start: "2026-12-24", time: "", title: "เริ่มปิดเทอมคริสต์มาส-ปีใหม่", kind: "holiday" },
    { start: "2027-04-28", end: "2027-04-30", time: "", title: "เที่ยวปราณบุรี", kind: "trip" },
  ];
  const FIRST = { y: 2026, m: 9 };   // October 2026 (month index 0-11)
  const LAST = { y: 2027, m: 11 };   // December 2027
  const OPEN_DAY = "2026-10-14";     // the channel's first day: the calendar starts here
  const KIND = { politics: "การเมือง", school: "โรงเรียน", holiday: "ปิดเทอม/วันหยุด", trip: "เที่ยว" };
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
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // every day an event touches -> [event, position]
  const byDay = {};
  EVENTS.forEach(ev => {
    const a = parse(ev.start), b = parse(ev.end || ev.start);
    for (let t = new Date(a.y, a.m, a.d); t <= new Date(b.y, b.m, b.d); t.setDate(t.getDate() + 1)) {
      const k = iso(t.getFullYear(), t.getMonth(), t.getDate());
      const pos = ev.end ? (k === ev.start ? "first" : k === ev.end ? "last" : "mid") : "one";
      (byDay[k] = byDay[k] || []).push([ev, pos]);
    }
  });

  let cur = Math.min(Math.max(idx(now.getFullYear(), now.getMonth()), LO), HI);
  let picked = byDay[todayIso] ? todayIso : null;
  let busy = false;

  const stack = root.querySelector(".cal-stack");
  const prev = root.querySelector(".cal-prev");
  const next = root.querySelector(".cal-next");
  const todayBtn = root.querySelector(".cal-today");
  const jump = root.querySelector(".cal-jump");
  const detail = document.getElementById("cal-detail");

  for (let i = LO; i <= HI; i++) {
    const o = document.createElement("option");
    o.value = i;
    o.textContent = `${MONTHS[i % 12]} ${Math.floor(i / 12) + 543}`;
    jump.append(o);
  }

  function page(i) {
    const y = Math.floor(i / 12), m = i % 12;
    const pg = document.createElement("div");
    pg.className = "cal-page";
    const head = document.createElement("div");
    head.className = "cal-head";
    head.innerHTML = `<span class="cal-en"></span><b class="cal-month"></b><span class="cal-year"></span>`;
    head.querySelector(".cal-en").textContent = EN[m];
    head.querySelector(".cal-month").textContent = MONTHS[m];
    head.querySelector(".cal-year").textContent = `พ.ศ. ${y + 543}`;
    pg.append(head);
    const grid = document.createElement("div");
    grid.className = "cal-grid";
    DAYS.forEach((d, j) => {
      const h = document.createElement("div");
      h.className = "cal-dow" + (j === 0 || j === 6 ? " we" : "");
      h.textContent = d;
      grid.append(h);
    });
    const lead = new Date(y, m, 1).getDay();
    const days = new Date(y, m + 1, 0).getDate();
    for (let j = 0; j < lead; j++) grid.append(Object.assign(document.createElement("div"), { className: "cal-cell out" }));
    for (let d = 1; d <= days; d++) {
      const k = iso(y, m, d);
      const evs = byDay[k] || [];
      const col = (lead + d - 1) % 7;
      const cell = document.createElement(evs.length ? "button" : "div");
      cell.className = "cal-cell" + (k === todayIso ? " today" : "") + (k === picked ? " picked" : "") +
        (evs.length ? " has" : "") + (k < OPEN_DAY ? " before" : "") + (col === 0 || col === 6 ? " we" : "");
      if (evs.length) {
        cell.type = "button";
        cell.dataset.day = k;
        cell.setAttribute("aria-label", `${thai(k)}: ${evs.map(([e]) => e.title).join(", ")}`);
      }
      const num = document.createElement("span");
      num.className = "cal-num";
      num.textContent = d;
      cell.append(num);
      if (k === OPEN_DAY) cell.append(Object.assign(document.createElement("span"), { className: "cal-open", textContent: "เปิดช่อง" }));
      evs.forEach(([ev, pos]) => {
        const chip = document.createElement("span");
        chip.className = `cal-chip k-${ev.kind} p-${pos}`;
        chip.textContent = pos === "mid" || pos === "last" ? " " : (ev.time && ev.time !== "ทั้งวัน" ? ev.time.split("–")[0] + " " : "") + ev.title;
        cell.append(chip);
      });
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

  // dir > 0: the top page flips up over the rings and the next month is underneath;
  // dir < 0: the earlier month falls back down over the current one
  function turn(to) {
    if (busy || to === cur || to < LO || to > HI) return;
    const dir = Math.sign(to - cur);
    const old = stack.querySelector(".cal-page.top");
    cur = to;
    controls();
    const fresh = page(cur);
    if (!old || reduce) {
      stack.replaceChildren(fresh);
      fresh.classList.add("top");
      if (reduce && old) fresh.classList.add("fade");
      return;
    }
    busy = true;
    if (dir > 0) {
      stack.insertBefore(fresh, old);
      fresh.classList.add("top");
      old.classList.remove("top");
      old.classList.add("flip-up");
      old.addEventListener("animationend", () => { old.remove(); busy = false; }, { once: true });
    } else {
      fresh.classList.add("top", "flip-down");
      stack.append(fresh);
      old.classList.remove("top");
      fresh.addEventListener("animationend", () => { old.remove(); fresh.classList.remove("flip-down"); busy = false; }, { once: true });
    }
  }

  function show(k) {
    const evs = byDay[k] || [];
    detail.replaceChildren();
    const h = document.createElement("h3");
    h.textContent = thai(k);
    detail.append(h);
    evs.forEach(([ev]) => {
      const row = document.createElement("div");
      row.className = `cal-ev k-${ev.kind}`;
      row.innerHTML = `<span class="cal-ev-kind"></span><b></b><small></small>`;
      row.querySelector(".cal-ev-kind").textContent = KIND[ev.kind] || "";
      row.querySelector("b").textContent = ev.title;
      row.querySelector("small").textContent = ev.end ? `${thai(ev.start)} – ${thai(ev.end)}` : (ev.time || "");
      detail.append(row);
    });
    detail.hidden = false;
    stack.querySelectorAll(".cal-cell.picked").forEach(c => c.classList.remove("picked"));
    const c = stack.querySelector(`.cal-page.top [data-day="${k}"]`);
    if (c) c.classList.add("picked");
  }

  stack.addEventListener("click", e => {
    const c = e.target.closest(".cal-cell.has");
    if (c) { picked = c.dataset.day; show(picked); }
  });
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

  const up = document.getElementById("cal-upcoming");
  if (up) {
    EVENTS.filter(e => (e.end || e.start) >= todayIso).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 6).forEach(ev => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `cal-up k-${ev.kind}`;
      b.innerHTML = `<time></time><b></b><small></small>`;
      b.querySelector("time").textContent = ev.end ? `${thai(ev.start)} – ${thai(ev.end)}` : thai(ev.start);
      b.querySelector("b").textContent = ev.title;
      b.querySelector("small").textContent = ev.time || KIND[ev.kind];
      b.addEventListener("click", () => {
        const p = parse(ev.start);
        picked = ev.start;
        const to = idx(p.y, p.m);
        if (to === cur) show(ev.start);
        else { turn(to); setTimeout(() => show(ev.start), reduce ? 0 : 700); }
      });
      up.append(b);
    });
  }

  const first = page(cur);
  first.classList.add("top");
  stack.append(first);
  controls();
  if (picked) show(picked);
})();
