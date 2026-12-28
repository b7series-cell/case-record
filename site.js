"use strict";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
// Storage can be off in private mode. The page still works, it just forgets.
const memory = { get(k) { try { return JSON.parse(sessionStorage.getItem(k) ?? localStorage.getItem(k)); } catch { return null; } }, set(box, k, v) { try { box().setItem(k, JSON.stringify(v)); } catch { /* not saved */ } } };
const split = q => q.trim().toLowerCase().split(/\s+/).filter(Boolean);
const quietScroll = matchMedia("(prefers-reduced-motion: reduce)");

function home() {
  const board = $(".board"), cols = $$(".col"), tabs = $$(".tabs a"), form = $("#find"), said = $("#said"), latest = $(".latest"), row = $(".tabs");
  const slides = matchMedia("(max-width: 47.99rem)");
  const save = memory.get("board") ?? {}, opened = new Set(save.opened);
  // On a phone a long stage starts with its 8 newest people. The number is also in style.css.
  const most = 8, extra = new Map();
  let at = 0, wait, goal = null;  // goal: the tab just tapped, while the board slides to it
  form.hidden = false;

  // On a phone the board is as tall as the stage on show, so a short stage leaves no gap below it.
  const fit = (...i) => { board.style.height = slides.matches ? `${Math.max(...i.filter(n => cols[n]).map(n => cols[n].offsetHeight))}px` : ""; };
  const keep = () => { memory.set(() => localStorage, "board.stage", cols[at].id); memory.set(() => sessionStorage, "board", { y: scrollY, opened: [...opened], q: form.q.value, office: form.office.value, state: form.state.value, party: form.party.value }); };
  function mark(i) {
    at = i;
    tabs.forEach((t, n) => { t.classList.toggle("on", n === i); n === i ? t.setAttribute("aria-current", "true") : t.removeAttribute("aria-current"); });
    const t = tabs[i];
    row.scrollTo({ left: t.offsetLeft - (row.clientWidth - t.offsetWidth) / 2, behavior: quietScroll.matches ? "auto" : "smooth" });
  }
  const top = () => { const y = board.getBoundingClientRect().top + scrollY - row.offsetHeight; if (scrollY > y) scrollTo(0, y); };
  function show(i, jump) {
    const from = at;
    mark(i); fit(from, i);
    const moving = !jump && slides.matches && !quietScroll.matches;
    board.scrollTo({ left: slides.matches ? i * board.clientWidth : cols[i].offsetLeft - board.offsetLeft, behavior: jump || quietScroll.matches ? "instant" : "smooth" });
    goal = moving ? i : null;
    if (!moving) fit(i);
    if (!jump) top();
    keep();
  }
  row.addEventListener("click", e => { const i = tabs.indexOf(e.target.closest("a")); if (i >= 0) { e.preventDefault(); show(i); } });
  // Browsers should settle on a stage by themselves. When one stops between two, finish the slide.
  let touching = false;
  const settled = () => {
    if (touching || !slides.matches) return;
    const w = board.clientWidth, x = board.scrollLeft, i = goal ?? Math.min(cols.length - 1, Math.round(x / w));
    if (i !== at) { mark(i); top(); }
    if (Math.abs(x - i * w) > 1) return board.scrollTo({ left: i * w, behavior: quietScroll.matches ? "instant" : "smooth" });
    goal = null; fit(at); keep();
  };
  const later = () => { clearTimeout(wait); wait = setTimeout(settled, 110); };
  board.addEventListener("touchstart", () => { touching = true; goal = null; }, { passive: true });
  for (const t of ["touchend", "touchcancel"]) board.addEventListener(t, e => { touching = e.touches.length > 0; later(); }, { passive: true });
  board.addEventListener("scroll", () => {
    if (!slides.matches) return;
    const x = board.scrollLeft / board.clientWidth;
    if (x % 1) fit(Math.floor(x), Math.ceil(x), at);
    later();
  }, { passive: true });

  for (const col of cols) {
    const people = $$(".card", col), n = people.length - most;
    if (n < 4) continue;  // Not worth a tap.
    const x = document.createElement("button");
    x.type = "button"; x.className = "rest"; x.textContent = `Show ${n} more`;
    x.onclick = () => { opened.add(col.id); find(); $("a", people[most]).focus({ preventScroll: true }); keep(); };
    $("ul", col).after(x); extra.set(col, x);
  }

  function find() {
    const q = split(form.q.value), want = ["office", "state", "party"].filter(k => form[k].value), busy = q.length || want.length, hits = [];
    cols.forEach((col, n) => {
      let found = 0;
      for (const card of $$(".card", col)) {
        const fits = want.every(k => card.dataset[k].split("|").includes(form[k].value)), news = $$(".news", card);
        const match = news.filter(x => q.every(w => card.dataset.text.includes(w) || x.dataset.text.includes(w)));
        card.hidden = !(fits && match.length);
        news.forEach(x => x.hidden = x !== (match[0] ?? news[0]));
        // A name finds everything that person has at this stage. A topic finds only the matters about it.
        if (!card.hidden) found += match.length;
      }
      hits.push(found);
      const b = $("b", tabs[n]);
      b.textContent = busy ? found : b.dataset.n;
      tabs[n].classList.toggle("off", busy > 0 && !found);
    });
    const names = hits.flatMap((n, i) => n ? [[i, n]] : []);
    cols.forEach((col, n) => {
      const none = $(".none", col), empty = !$(".card", col);
      none.hidden = !empty && hits[n] > 0;
      $$("button", none).forEach(x => x.remove());
      if (busy && !hits[n]) for (const [i, k] of names) { const x = document.createElement("button"); x.type = "button"; x.textContent = `${$("span", tabs[i]).textContent}: ${k}`; x.onclick = () => { show(i); tabs[i].focus({ preventScroll: true }); }; none.append(x); }
    });
    said.textContent = !busy ? "" : names.length ? `Matches: ${names.map(([i, k]) => `${$("span", tabs[i]).textContent} ${k}`).join(", ")}` : "No match at any stage. Try a last name, a state or a topic.";
    $("#on").textContent = want.length ? ` (${want.length})` : "";
    $("button[type=reset]", form).hidden = !busy;
    latest.hidden = busy > 0;
    // A search looks at everyone, so nothing is held back then.
    for (const [col, x] of extra) { const cut = !busy && !opened.has(col.id); col.classList.toggle("cut", cut); x.hidden = !cut; }
    fit(at);
  }
  form.addEventListener("input", () => { find(); keep(); });
  form.addEventListener("submit", e => { e.preventDefault(); form.q.blur(); });
  form.addEventListener("reset", () => setTimeout(() => { find(); keep(); form.q.focus(); }));

  for (const k of ["q", "office", "state", "party"]) if (save[k]) form[k].value = save[k];
  const open = yes => { $("#opts").hidden = !yes; $("#filter").setAttribute("aria-expanded", yes); fit(at); };
  $("#filter").addEventListener("click", () => open($("#opts").hidden));
  open(!!(save.office || save.state || save.party));
  find();
  const stage = () => Math.max(0, cols.findIndex(c => c.id === (location.hash.slice(1) || memory.get("board.stage"))));
  history.scrollRestoration = "manual";
  const settle = () => { show(stage(), true); if (save.y) scrollTo(0, save.y); };
  settle();
  // The address may name a stage once. After that, the reader's own place wins.
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  document.fonts.ready.then(() => { fit(at); if (save.y) scrollTo(0, save.y); });
  addEventListener("scroll", () => { clearTimeout(home.t); home.t = setTimeout(keep, 120); }, { passive: true });
  addEventListener("pagehide", keep);
  addEventListener("resize", () => { if (slides.matches) board.scrollTo({ left: at * board.clientWidth, behavior: "instant" }); fit(at); });
}

function person() {
  const cells = $$(".mini a"), rows = $$(".matters li"), title = $("#list");
  const draw = () => {
    const on = cells.find(c => c.hash === location.hash) ?? cells[0], s = on.dataset.stage;
    cells.forEach(c => { c.classList.toggle("on", c === on); c === on ? c.setAttribute("aria-current", "true") : c.removeAttribute("aria-current"); });
    rows.forEach(r => r.hidden = s !== "all" && r.dataset.stage !== s);
    title.textContent = s === "all" ? "All matters, newest first" : `${$("span", on).textContent}, newest first`;
  };
  cells.forEach(c => c.addEventListener("click", e => { e.preventDefault(); history.replaceState(null, "", c.hash); draw(); }));
  addEventListener("hashchange", draw);
  draw();
}

function names() {
  const q = $("#q"), rows = $$(".az li");
  $("#names").hidden = false;
  const draw = () => {
    const w = split(q.value);
    let n = 0;
    for (const r of rows) n += !(r.hidden = !w.every(x => r.dataset.text.includes(x)));
    for (const s of $$(".az section")) s.hidden = !$("li:not([hidden])", s);
    $(".letters").hidden = w.length > 0;
    $("#said").textContent = !w.length ? "" : n ? `${n} ${n === 1 ? "person" : "people"}` : "No match. Try a last name, a state or a topic.";
  };
  q.addEventListener("input", draw);
  $("#names").addEventListener("submit", e => e.preventDefault());
  draw();
}

function report() {
  const form = $("#report"), said = $("#said"), button = $("button", form), from = new URLSearchParams(location.search).get("page");
  if (from) form.page.value = from.slice(0, 200);
  const say = (text, good) => { said.textContent = text; said.className = good ? "good" : "bad"; said.focus(); };
  const unsure = "We could not confirm that your report arrived. Your text is still here, so you can try again later.";
  const answers = {
    repeat: "We already have this report. You do not need to send it again.",
    invalid: "The report was not sent. Check each field and try again.",
    limit: "The report was not sent. We have reached today's limit. Please try again tomorrow.",
    busy: "The report was not sent. The form is busy. Please try again in a minute.",
    error: unsure,
  };
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const wrong = [...form.elements].find(x => { if (x.type === "text" || x.type === "textarea") x.value = x.value.trim(); return !x.checkValidity(); });
    for (const x of form.elements) x.removeAttribute("aria-invalid");
    if (wrong) {
      wrong.setAttribute("aria-invalid", "true");
      say({ page: "Name the page.", wrong: "Say what is wrong.", source: "The source link should start with https:// or http://.", email: "Check the email address, or leave it empty." }[wrong.name], false);
      return wrong.focus();
    }
    if (!form.dataset.send) return say("The form is not connected yet. Nothing was sent.", false);
    button.disabled = true; button.textContent = "Sending";
    let result;
    try {
      // A plain form post, so the browser does not ask Google for permission first.
      const reply = await fetch(form.dataset.send, { method: "POST", body: new URLSearchParams(new FormData(form)), credentials: "omit", signal: AbortSignal.timeout(30000) });
      result = (await reply.json()).result;
    } catch { /* No answer we can read, so we do not know. */ }
    button.disabled = false; button.textContent = "Send report";
    if (result === "sent") { form.reset(); form.page.value = from?.slice(0, 200) ?? ""; say("Your report was sent. Thank you.", true); }
    else say(answers[result] ?? unsure, result === "repeat");
  });
}

const kind = document.body.className;
if (kind === "home") home(); else if (kind === "person") person(); else if (kind === "people") names(); else if (kind === "report") report();

// A poll leaves the page after 90 days, even if the site was not built again.
for (const x of document.querySelectorAll("[data-until]")) if (x.dataset.until < new Date().toISOString().slice(0, 10)) x.remove();
