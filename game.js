(() => {
  "use strict";

  const ROUNDS = 7;
  const ROUND_SECONDS = 25;
  const MAX_SPEED_BONUS = 10;
  const LAUNCH_DATE = "2026-11-30"; // Daily #1
  const STORE_KEY = "grillion-v1";

  const CATS = window.GRILLION_CATEGORIES;
  const $ = (id) => document.getElementById(id);

  // ---------- storage (safe) ----------
  function load() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; }
  }
  function save(data) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch { /* ignore */ }
  }

  // ---------- dates & seeded random ----------
  function todayKey() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${m}-${day}`;
  }
  function dailyNumber(key) {
    const [y, m, d] = key.split("-").map(Number);
    const [ly, lm, ld] = LAUNCH_DATE.split("-").map(Number);
    return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ly, lm - 1, ld)) / 86400000) + 1;
  }
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(a) {
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pickCategories(rand) {
    const arr = CATS.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.slice(0, Math.min(ROUNDS, arr.length));
  }

  // ---------- answer matching ----------
  function norm(s) {
    return s.toLowerCase()
      .normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/&/g, "and")
      .replace(/^(the|a|an)\s+/, "")
      .replace(/[^a-z0-9]/g, "");
  }
  function singular(k) {
    if (k.length > 4 && k.endsWith("ies")) return k.slice(0, -3) + "y";
    if (k.length > 4 && /(ches|shes|xes|oes)$/.test(k)) return k.slice(0, -2);
    if (k.length > 3 && k.endsWith("s") && !k.endsWith("ss")) return k.slice(0, -1);
    return k;
  }
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 99;
    const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let prev = dp[0]; dp[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const tmp = dp[j];
        dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = tmp;
      }
    }
    return dp[b.length];
  }
  function buildIndex(cat) {
    if (cat._index) return cat._index;
    const idx = new Map();
    for (const ans of cat.answers) {
      for (const name of [ans.a, ...(ans.alt || [])]) {
        const k = norm(name);
        idx.set(k, ans);
        idx.set(singular(k), ans);
      }
    }
    cat._index = idx;
    return idx;
  }
  function match(cat, input) {
    const k = norm(input);
    if (!k) return null;
    const idx = buildIndex(cat);
    if (idx.has(k)) return idx.get(k);
    const s = singular(k);
    if (idx.has(s)) return idx.get(s);
    for (const w of cat.strip || []) {
      const sw = norm(w);
      if (k.endsWith(sw) && k.length > sw.length) {
        const base = k.slice(0, -sw.length);
        if (idx.has(base)) return idx.get(base);
        if (idx.has(singular(base))) return idx.get(singular(base));
      }
    }
    // forgive small typos
    if (cat.exact) return null;
    const allowed = k.length >= 9 ? 2 : k.length >= 5 ? 1 : 0;
    if (!allowed) return null;
    let best = null, bestD = allowed + 1;
    for (const [key, ans] of idx) {
      const d = lev(k, key);
      if (d < bestD) { bestD = d; best = ans; }
    }
    return best;
  }

  // ---------- tiers ----------
  function tierOf(points) {
    if (points >= 85) return { name: "Legendary", cls: "t-legendary", emoji: "🟨" };
    if (points >= 60) return { name: "Epic", cls: "t-epic", emoji: "🟪" };
    if (points >= 35) return { name: "Rare", cls: "t-rare", emoji: "🟦" };
    if (points >= 15) return { name: "Uncommon", cls: "t-uncommon", emoji: "🟩" };
    return { name: "Common", cls: "t-common", emoji: "🟫" };
  }
  const MISS = { name: "Miss", cls: "t-miss", emoji: "⬛" };

  function rankFor(score) {
    if (score >= 550) return "🦍 Silverback Legend";
    if (score >= 420) return "🍌 Jungle Champion";
    if (score >= 300) return "🌴 Canopy Climber";
    if (score >= 180) return "🌿 Vine Swinger";
    if (score >= 80) return "🐒 Little Monke";
    return "🥚 Fresh Hatchling";
  }

  // ---------- screens ----------
  function show(name) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    $("screen-" + name).classList.add("active");
    if (name === "home") renderHome();
  }
  document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => show(b.dataset.go)));

  // ---------- home ----------
  function renderHome() {
    const data = load();
    const key = todayKey();
    $("daily-num").textContent = "#" + dailyNumber(key);
    const today = data.daily && data.daily[key];
    $("daily-status").textContent = today
      ? `You scored ${today.score} today. Tap to see your result.`
      : "New puzzle every day. One try only!";

    const days = Object.values(data.daily || {});
    const bestDaily = days.reduce((m, d) => Math.max(m, d.score), 0);
    $("stats").innerHTML = `
      <div class="stat"><b>${days.length}</b><span>Dailies</span></div>
      <div class="stat"><b>${bestDaily}</b><span>Best daily</span></div>
      <div class="stat"><b>${data.bestPractice || 0}</b><span>Best practice</span></div>`;
  }

  // ---------- game state ----------
  let game = null;
  let timerId = null;

  function startGame(mode) {
    const key = todayKey();
    if (mode === "daily") {
      const data = load();
      if (data.daily && data.daily[key]) { showResults(data.daily[key].game); return; }
    }
    const rand = mode === "daily" ? mulberry32(hashStr("grillion-" + key)) : Math.random;
    game = {
      mode, key,
      num: dailyNumber(key),
      cats: pickCategories(rand),
      round: 0,
      score: 0,
      results: []
    };
    show("play");
    startRound();
  }

  function startRound() {
    const cat = game.cats[game.round];
    $("round-label").textContent = `Prompt ${game.round + 1} / ${game.cats.length}`;
    $("score-label").textContent = `${game.score} pts`;
    $("mode-label").textContent = game.mode === "daily" ? `Daily #${game.num}` : "Practice";
    $("prompt-text").textContent = cat.prompt;
    $("answer-form").classList.remove("hidden");
    $("reveal").classList.add("hidden");
    const input = $("answer-input");
    input.value = "";
    input.disabled = false;
    input.focus();

    game.roundStart = performance.now();
    game.locked = false;
    tick();
    timerId = setInterval(tick, 100);
  }

  function secondsLeft() {
    return Math.max(0, ROUND_SECONDS - (performance.now() - game.roundStart) / 1000);
  }

  function tick() {
    const left = secondsLeft();
    const bar = $("timer-bar");
    bar.style.width = (left / ROUND_SECONDS) * 100 + "%";
    bar.classList.toggle("low", left <= 5);
    $("time-left").textContent = `${Math.ceil(left)}s left`;
    if (left <= 0) lockIn(null);
  }

  function lockIn(text) {
    if (game.locked) return;
    game.locked = true;
    clearInterval(timerId);

    const cat = game.cats[game.round];
    const left = secondsLeft();
    const hit = text ? match(cat, text) : null;
    const base = hit ? hit.r : 0;
    const bonus = hit ? Math.round((left / ROUND_SECONDS) * MAX_SPEED_BONUS) : 0;
    const total = base + bonus;
    game.score += total;

    game.results.push({
      prompt: cat.prompt,
      typed: text || "",
      answer: hit ? hit.a : null,
      base, bonus, total
    });

    renderReveal(cat, text, hit, base, bonus);
  }

  function renderReveal(cat, text, hit, base, bonus) {
    $("answer-input").disabled = true;
    $("answer-form").classList.add("hidden");
    $("time-left").textContent = "";
    $("score-label").textContent = `${game.score} pts`;

    const main = $("reveal-main");
    if (hit) {
      const t = tierOf(base);
      main.innerHTML = `
        <p class="reveal-answer">${esc(hit.a)} <span class="tier ${t.cls}">${t.name}</span></p>
        <p class="points">+${base}${bonus ? ` <small class="muted">+${bonus} speed</small>` : ""}</p>`;
    } else {
      main.innerHTML = `
        <p class="reveal-answer">${text ? `"${esc(text)}" isn't on the list` : "Time's up!"} <span class="tier t-miss">Miss</span></p>
        <p class="points">+0</p>`;
      $("prompt-text").parentElement.classList.add("shake");
      setTimeout(() => $("prompt-text").parentElement.classList.remove("shake"), 350);
    }

    const rarest = cat.answers
      .filter((a) => a !== hit)
      .sort((a, b) => b.r - a.r)
      .slice(0, 5);
    $("reveal-rare").innerHTML = `
      <p class="muted small">Rarest answers:</p>
      <ul class="rare-list">${rarest.map((a) => `<li>${esc(a.a)} <small>${a.r}</small></li>`).join("")}</ul>`;

    $("btn-next").textContent = game.round + 1 < game.cats.length ? "Next" : "See results";
    $("reveal").classList.remove("hidden");
    $("btn-next").focus();
  }

  function next() {
    game.round++;
    if (game.round < game.cats.length) { startRound(); return; }
    finish();
  }

  function finish() {
    const data = load();
    const snapshot = {
      mode: game.mode, key: game.key, num: game.num,
      score: game.score, results: game.results
    };
    if (game.mode === "daily") {
      data.daily = data.daily || {};
      data.daily[game.key] = { score: game.score, game: snapshot };
    } else {
      data.bestPractice = Math.max(data.bestPractice || 0, game.score);
    }
    save(data);
    showResults(snapshot);
  }

  function showResults(g) {
    $("results-mode").textContent = g.mode === "daily" ? `Daily #${g.num}` : "Practice";
    $("results-score").textContent = g.score;
    $("results-rank").textContent = rankFor(g.score);
    $("results-grid").textContent = g.results.map((r) => (r.answer ? tierOf(r.base) : MISS).emoji).join("");
    $("results-list").innerHTML = g.results.map((r) => `
      <li>
        <span><span class="q">${esc(r.prompt)}</span>${r.answer ? esc(r.answer) : `<span class="muted">${r.typed ? esc(r.typed) + " ✗" : "no answer"}</span>`}</span>
        <span>${r.total}</span>
      </li>`).join("");
    $("share-msg").textContent = "";
    $("btn-share").onclick = () => share(g);
    show("results");
  }

  function share(g) {
    const grid = g.results.map((r) => (r.answer ? tierOf(r.base) : MISS).emoji).join("");
    const title = g.mode === "daily" ? `Grillion #${g.num}` : "Grillion Practice";
    const text = `${title} 🦍\n${grid}\n${g.score} pts · ${rankFor(g.score)}\n${location.href.split("#")[0]}`;
    const done = () => { $("share-msg").textContent = "Copied! Paste it anywhere."; };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, done) {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch { $("share-msg").textContent = text; }
    ta.remove();
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // ---------- wiring ----------
  $("btn-daily").addEventListener("click", () => startGame("daily"));
  $("btn-practice").addEventListener("click", () => startGame("practice"));
  $("btn-again").addEventListener("click", () => startGame("practice"));
  $("btn-how").addEventListener("click", () => show("how"));
  $("btn-next").addEventListener("click", next);
  $("answer-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = $("answer-input").value.trim();
    if (!v) return;
    lockIn(v);
  });

  renderHome();
})();
