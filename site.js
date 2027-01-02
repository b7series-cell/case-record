"use strict";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
// Storage can be off in private mode. The page still works, it just forgets.
const memory = { get(k) { try { return JSON.parse(sessionStorage.getItem(k) ?? localStorage.getItem(k)); } catch { return null; } }, set(box, k, v) { try { box().setItem(k, JSON.stringify(v)); } catch { /* not saved */ } } };
const split = q => q.trim().toLowerCase().split(/\s+/).filter(Boolean);

function news() {
  // Phones start with three rows. Without this script all five show.
  const box = $(".feed"), rows = $$("li", box), more = $("#all-new");
  if (rows.length < 4) return;
  more.textContent = `Show ${rows.length - 3} more`;
  more.hidden = false;
  box.classList.add("short");
  more.addEventListener("click", () => { box.classList.toggle("short"); more.hidden = true; $("a", rows[3]).focus({ preventScroll: true }); });
}

function home() {
  news();
  const form = $("#find"), said = $("#said"), more = $("#more"), cards = $$(".card").map(el => ({ el, items: $$(".case li", el) })), rows = cards.flatMap(c => c.items), groups = $$(".groups button"), list = $(".cards"), step = 20, keys = ["stage", "office", "state", "party"];
  const named = new URLSearchParams(location.search).get("group"), hash = location.hash.slice(1);
  let save = memory.get("board") ?? {}, group, shown;
  // An address that names a stage or a group is a fresh start. Otherwise the reader's own place comes back.
  if (hash && [...form.stage.options].some(o => o.value === hash)) save = { stage: hash };
  else if (named !== null && named !== save.group) save = {};
  const pick = g => { group = groups.some(x => x.dataset.group === g) ? g : ""; };
  const full = () => { const x = groups.find(x => x.dataset.group === group); return x.getAttribute("aria-label") ?? x.textContent; };
  const count = hits => { const n = hits.reduce((a, c) => a + c.fit.length, 0); return `${hits.length} ${hits.length === 1 ? "person" : "people"}, ${n} ${n === 1 ? "case" : "cases"}`; };
  const keep = () => memory.set(() => sessionStorage, "board", { y: scrollY, shown, group, q: form.q.value, ...Object.fromEntries(keys.map(k => [k, form[k].value])) });
  // The group stays in the address, so it can be shared and going back keeps it.
  const address = () => { const u = new URL(location.href); u.hash = ""; group ? u.searchParams.set("group", group) : u.searchParams.delete("group"); history.replaceState(null, "", u.href.replace(/#$/, "")); };

  function find() {
    const q = split(form.q.value), want = keys.filter(k => form[k].value), busy = q.length || want.length;
    const fits = (r, skip) => (!group || r.dataset.group === group) && want.every(k => k === skip || r.dataset[k].split("|").includes(form[k].value)) && q.every(w => r.dataset.text.includes(w));
    // A card shows that person's newest matter that fits, and the cards follow those dates.
    for (const c of cards) c.fit = c.items.filter(r => fits(r));
    const hits = cards.filter(c => c.fit.length).sort((a, b) => a.fit[0].dataset.at < b.fit[0].dataset.at ? 1 : a.fit[0].dataset.at > b.fit[0].dataset.at ? -1 : 0);
    const pool = rows.filter(r => fits(r, "stage")), left = hits.length - shown;
    for (const c of cards) c.el.hidden = true;
    hits.forEach((c, n) => { c.el.hidden = n >= shown; c.el.dataset.group = c.fit[0].dataset.group; c.items.forEach(r => r.hidden = r !== c.fit[0]); });
    if (hits.some((c, n) => list.children[n] !== c.el)) list.prepend(...hits.map(c => c.el));
    for (const o of form.stage.options) o.textContent = `${o.dataset.name} (${pool.filter(r => !o.value || r.dataset.stage === o.value).length})`;
    groups.forEach(x => x.setAttribute("aria-pressed", x.dataset.group === group));
    said.textContent = !group && !busy ? "" : (group ? `${full()}: ` : "") + (hits.length ? `${count(hits)}${busy ? " found" : ""}` : busy ? "no match. Try a last name, a state or a topic." : "no cases in this group.");
    if (!group) said.textContent = said.textContent.replace(/^n/, "N");
    $("#on").textContent = want.length ? ` (${want.length})` : "";
    $("button[type=reset]", form).hidden = !busy;
    more.hidden = left <= 0;
    more.textContent = `Show ${Math.min(step, left)} more`;
    return hits;
  }
  const fresh = () => { shown = step; find(); keep(); };
  more.addEventListener("click", () => { const from = shown; shown += step; $("a", find()[from].el).focus({ preventScroll: true }); keep(); });
  $(".groups").addEventListener("click", e => {
    const x = e.target.closest("button");
    if (!x) return;
    pick(x.dataset.group); address(); fresh();
    said.textContent ||= `All: ${count(cards)}`;
  });
  form.addEventListener("input", fresh);
  form.addEventListener("submit", e => { e.preventDefault(); form.q.blur(); });
  form.addEventListener("reset", () => setTimeout(() => { fresh(); form.q.focus(); }));
  const open = yes => { $("#opts").hidden = !yes; $("#filter").setAttribute("aria-expanded", yes); };
  $("#filter").addEventListener("click", () => open($("#opts").hidden));
  addEventListener("hashchange", () => { if ([...form.stage.options].some(o => o.value && "#" + o.value === location.hash)) { form.stage.value = location.hash.slice(1); address(); open(true); fresh(); } });

  const search = () => { if (location.hash !== "#q") return; address(); $("#latest").scrollIntoView(); form.q.focus({ preventScroll: true }); };
  addEventListener("hashchange", search);
  form.hidden = $(".groups").hidden = false;
  for (const k of ["q", ...keys]) if (save[k]) form[k].value = save[k];
  pick(named ?? save.group ?? ""); shown = save.shown ?? step;
  address(); open(keys.some(k => form[k].value)); find();
  history.scrollRestoration = "manual";
  // A link to a search, a stage or a group lands on the cards, not on the introduction above them.
  const wanted = hash === "q", land = hash || named;
  const back = () => { if (land) $("#latest").scrollIntoView(); if (!wanted && save.y > (land ? scrollY : 0)) scrollTo(0, save.y); };
  if (wanted) form.q.focus({ preventScroll: true });
  back(); document.fonts.ready.then(back);
  addEventListener("scroll", () => { clearTimeout(home.t); home.t = setTimeout(keep, 120); }, { passive: true });
  addEventListener("pagehide", keep);
}

function person() {
  // One claim closes when another opens, which can push the new one off the top of the screen.
  $$(".claim details").forEach(d => d.addEventListener("toggle", () => { if (d.open && d.getBoundingClientRect().top < 0) d.scrollIntoView(); }));
  // The page's own address opens a view. This only tells screen readers which one is open.
  const views = $$(".views a"), mark = () => views.forEach(a => (a.hash === "#claims") === (location.hash === "#claims") ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
  addEventListener("hashchange", mark); mark();
  const cells = $$(".mini a"), rows = $$(".matters li"), title = $("#list");
  if (!cells.length) return;  // One matter needs no stage picker.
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

$("#find-link").hidden = false;  // Search needs this script.
const kind = document.body.className;
if (kind === "home") home(); else if (kind === "person") person(); else if (kind === "people") names(); else if (kind === "report") report();

// A poll leaves the page after 90 days, even if the site was not built again.
for (const x of document.querySelectorAll("[data-until]")) if (x.dataset.until < new Date().toISOString().slice(0, 10)) x.remove();
