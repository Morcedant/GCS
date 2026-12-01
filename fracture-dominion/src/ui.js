// The browser game: the hex map on a canvas, the side panel, the turn bar and the dialogs.
import { key, parse, toPixel, fromPixel, distance, within } from "./hex.js";
import { HOME, ADMIRAL_POWERS, SITES, MINING, COUNTER, ROLES, DETECT, countersOf, counteredBy, SECTORS, COLLAPSE, INFLUENCE, SUPPLY, YARDS, FACTIONS, WORLDS, BUILDINGS, SHIPS, TECHS, RULES, PROTOTYPES, FOCUS, STANCES, SHIP_SHAPES, shipShape, shipLabel, FLEET_STYLES, PERSONALITIES, ADMIRAL_TRAITS, ADMIRAL_STEPS, TRADE, SIEGE, BATTERY, MARKET, FUEL, OUTPOST_BUY, ADVANCES, SCIENCE, WILDS, ENGINE, RELICS, WILD_LEVELS, AI_OPTIONS, AI_PRESETS, DEPOT_RAID, TRADERS, OUTPOST_TRADE, CRISIS } from "./data.js";
import { onTurnStep, canExplore, setExplore, minableFields, miningNow, engineCharge, wardensStand, territoryOf, territoryAt, powerOf, powerOn, powerWait, useAdmiralPower, siteSystems, sitesFor, seesFleet, cloaked, miningYields, miningIncome, fieldAt, newGame, endTurn, difficultyLabel, sendAllTo, undoSendAll, gunsMax, gunsUp, missingFit, canFoundStation, foundStation, refitPlace, needsDrydock, needsRefit, sendToDrydock, sendAllToDrydock, outpostSales, outpostOptions, buildAtOutpost, canRaidDepot, raidDepot, relicsOf, relicOwner, relicHeld, useRelic, shardTargets, engineHeld, engineActive, gateTargets, engineGate, advanceItem, advLevel, pacts, anomalyValue, availableAdvances, faction, player, coloniesOf, fleetsOf, fleetsAt, shipStats, fleetSpeed, armed, atWar, canSettle, maxPop, yields, totals,
  buildOptions, enqueue, dequeue, rush, rushCost, availableTechs, setResearch, setDestination, findPath, splitFleet, settle, invade, invasionOdds, barrage, barrageTargets, setMuster, musterFor, MUSTER_KINDS, fuelMax, fuelOf, turnStops, damagedShips, repairPlace, sendForRepairs, giftRegard, giveGift, amendsCost, makeAmends, acceptHint, proposeSweetened, exactTribute, denounce, joinWarPrice, askJoinWar, engaged, setWithdraw, detachShips, canCrossSealed, beaconSites, buildBeacon, usesReserve, fuelStock, fuelCap, fuelIncome, burnCost, setBurn, buildDepot, inSupplyAt, cargoOf, tankerPoints, tradeLinks, tradeIncome, tradeExotics, marketPrice, sellPrice, garrisonFactor, besieged,
  declareWar, propose, score, militaryPower, has, mergeFleets, DISCOVERY, focusOf, focusUsed, setFocus, inSupply, supplyRange, setStance, keepRuling, retire, unretire, proto, admTitle, admRank, admiralsOf, admiralCap, assignAdmiral, relieveAdmiral, allied } from "./game.js";
import { aiTurn } from "./ai.js";
import { eventsTurn, currentEvent, chooseEvent } from "./events.js";
import { riftZones, sendScoutToRift, crisisTurn, crisisState, coalitionTargets, coalitionAnswers, callCoalition, wardenThreats, wardenIntel, shareIntel } from "./crisis.js";
import { wildsTurn, wildsState, wildsLevel, setWildsLevel, protectedFrom } from "./wilds.js";
import { tradersTurn, convoyValue } from "./traders.js";
import { sectorsTurn, sectorsState, corridorsTurn, collapseState } from "./sectors.js";
import { showIntro } from "./intro.js";
import { peopleToken, peopleArt, installPeopleArt, PEOPLE_CLIP, LOOKS } from "./peoples.js";
import { envoysTurn, currentEnvoy, answerEnvoy, attitude } from "./envoys.js";
import { ensureDirectives, checkDirectives, directivesTurn, acceptDirective, progress, howText, authorityOf, opposition, ACTIVE_MAX, CAMPAIGNS, campaignDef, campaignText } from "./orders.js";
const VERSION = typeof BUILD === "string" ? BUILD : "development";
/** "Turn 12 of 200", or in open rule "Turn 212 · open rule". */
const turnText = () => (S.mode === "open" ? `Turn ${S.turn} · open rule` : `Turn ${S.turn} of ${RULES.maxTurns}`);

const SAVE_KEY = "fracture-dominion.save.v1";
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString("en-US");
const signed = (n) => (n >= 0 ? "+" : "−") + fmt(Math.abs(n));
const store = { get: () => { try { return localStorage.getItem(SAVE_KEY); } catch { return null; } }, set: (v) => { try { localStorage.setItem(SAVE_KEY, v); } catch {} } };

let S = null;                 // the game
let sel = null;               // { kind: "system"|"fleet", id }
let moveMode = false;
let tab = "selected";
const view = { x: 0, y: 0, zoom: 1, size: 26 };
let hoverHex = null;

// ---------- start ----------
// For automated tests only (?debug in the address): the game state, and where a hex is on screen.
function debugHook() {
  try { if (!/[?&]debug\b/.test(location.search)) return; } catch { return; }
  window.__dominion = { state: () => S, screenOf: (hex) => { const c = canvas(), r = c.getBoundingClientRect(), p = toPixel(hex, view.size); return { x: r.left + r.width / 2 + (p.x - view.x) * view.zoom, y: r.top + r.height / 2 + (p.y - view.y) * view.zoom }; }, centerOn: (h) => { centerOn(h); draw(); } };
}
/** The intro (intro.js): the theme with the prologue, or the uploaded video with the game's music held back. */
function playIntro() {
  try { const ip = JSON.parse(localStorage.getItem("dominion.intro.v1")) || {}; ip.seen = true; localStorage.setItem("dominion.intro.v1", JSON.stringify(ip)); } catch {}
  showIntro({
    peoples: FACTIONS.map((f) => ({ name: esc(f.people.replace(/ and .*/, "")), token: peopleArt(f.id, f.color, 84) })),
    // The intro always plays the main theme, whatever was playing before (a game's mood track, a quiet pause).
    onStart: () => {
      music.intro = true; music.themeDone = false; musicStart();
      const th = (music.tracks || []).find((t) => t.moodKey === "theme");
      if (th && music.prefs.on && !music.gaveUp && !(music.current === th && music.audio && !music.audio.ended)) { music.mood = "theme"; playTrack(th); renderMusicNow(); }
      else musicUpdate();   // (the list still loading: it picks the theme once it's in)
    },
    onVideo: () => { music.hold = true; if (music.audio) { const a = music.audio; fade(a, 0, 600, () => a.pause()); } },
    onDone: () => { music.intro = false; if (music.hold) { music.hold = false; music.audio = null; music.themeDone = true; } musicUpdate(); },   // the theme plays on to its end
  });
}
/** On load: a turn that started and never finished (the page froze, or was closed mid-turn) is noted in the error log, so
 * a bug report says where it stopped, and the player is told. */
function checkUnfinishedTurn() {
  let t = null; try { t = JSON.parse(localStorage.getItem("dominion.turnTrace")); localStorage.removeItem("dominion.turnTrace"); } catch {}
  if (!t || !t.step) return;
  logError(`End turn didn't finish (turn ${t.turn}): it was busy with ${t.step}`, new Error("turn did not finish"));
  setTimeout(() => {
    modal(`<h1>Last time, End turn didn't finish</h1><p>On turn ${t.turn} the turn stopped partway, while it was busy with <b>${esc(t.step)}</b>. Your game is as it was before you pressed End turn: nothing is lost.</p><p>Please download a bug report now and send it in: it has your save with the orders you'd given, and where the turn stopped, so it can be played back and fixed.</p><div class="btn-row"><button class="btn primary" id="ut-dl">Download a bug report</button><button class="btn" id="ut-close">Back to the game</button></div>`);
    $("ut-dl").onclick = () => downloadBugReport(`End turn didn't finish on turn ${t.turn}: ${t.step}`); $("ut-close").onclick = closeModal;
  }, 1200);
}
function boot() {
  checkUnfinishedTurn();
  bindMap();
  bindChrome();
  debugHook();
  const saved = store.get();
  const start = () => { if (saved) showNewGame(true); else showStarter(false); };
  // The intro on a first visit (and each time, if the player asks for it in the Menu).
  let ip = {}; try { ip = JSON.parse(localStorage.getItem("dominion.intro.v1")) || {}; } catch {}
  if (!ip.seen || ip.always) { start(); playIntro(); } else start();
}
function startGame(state) {
  S = state; sel = null; moveMode = false; tab = "selected"; music.mood = null; setTimeout(musicUpdate, 0);
  const cap = S.systems[player(S).capital];
  centerOn(cap.at); view.zoom = 1;
  select({ kind: "system", id: cap.id });
  tab = "objectives";   // the game opens on the race to win; the capital is selected, a click away
  ensureDirectives(S);
  $("app").hidden = false; closeModal();
  renderAll(); renderSteps();
  if (S.turn === 1 && !guideOn()) toast(`You lead ${player(S).name}. Explore, settle, and find out who else is out here.`);
}
function save() { if (S) store.set(JSON.stringify(S)); }
// ---- the error log: what went wrong, kept in this browser, to download and send in ----
const ERR_KEY = "dominion.errors.v1";
const errLog = { list: (() => { try { return JSON.parse(localStorage.getItem(ERR_KEY)) || []; } catch { return []; } })(), told: false };
/** Record an error (where: what the game was doing). Keeps the last 40. */
function logError(where, e) {
  const entry = { time: new Date().toISOString(), version: VERSION, where, message: String((e && e.message) || e || "unknown error"),
    stack: String((e && e.stack) || "").split("\n").slice(0, 14).join("\n"), turn: S ? S.turn : null, player: S ? player(S).id : null };
  errLog.list.push(entry); errLog.list = errLog.list.slice(-40);
  try { localStorage.setItem(ERR_KEY, JSON.stringify(errLog.list)); } catch {}
  return entry;
}
/** Everything needed to see what went wrong and play it again: the errors, the browser, the settings, and the save. */
function bugReport(note) {
  const g = S ? { seed: S.seed, size: S.size, turn: S.turn, player: player(S).id, rivals: S.factions.slice(1).map((f) => f.id), difficulty: S.difficulty, ai: S.aiOpts || null, mode: S.mode,
    wilds: wildsLevel(S), crisis: !S.crisisOff, sectors: !S.sectorsOff, collapses: !S.collapsesOff, recentLog: S.log.slice(-40).map((l) => `T${l.turn} ${l.kind}: ${l.text}`) } : null;
  return { report: "Fracture Lines: Dominion bug report", made: new Date().toISOString(), version: VERSION, note: note || "", browser: navigator.userAgent,
    screen: `${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio || 1}x`, errors: errLog.list, game: g, save: S ? JSON.stringify(S) : store.get() };
}
function downloadBugReport(note) {
  const blob = new Blob([JSON.stringify(bugReport(note), null, 1)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `dominion-bug-report-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
window.addEventListener("error", (ev) => { logError("page", ev.error || ev.message); if (!errLog.told) { errLog.told = true; try { toast("Something went wrong. Menu → Download a bug report, and send it in.", true); } catch {} } });
window.addEventListener("unhandledrejection", (ev) => { logError("background task", ev.reason); });

// ---------- the map ----------
const canvas = () => $("map");
function centerOn(hex) { const p = toPixel(hex, view.size); view.x = p.x; view.y = p.y; }
function screenToHex(cx, cy) {
  const c = canvas(), r = c.getBoundingClientRect();
  const x = (cx - r.left - r.width / 2) / view.zoom + view.x, y = (cy - r.top - r.height / 2) / view.zoom + view.y;
  return fromPixel(x, y, view.size);
}
function bindMap() {
  const c = canvas();
  let drag = null, moved = false;
  c.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, button: e.button }; moved = false; c.setPointerCapture(e.pointerId); });
  c.addEventListener("pointermove", (e) => {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 5) moved = true;
      if (moved) { view.x = drag.vx - dx / view.zoom; view.y = drag.vy - dy / view.zoom; draw(); }
    }
    const h = screenToHex(e.clientX, e.clientY);
    if (h !== hoverHex) { hoverHex = h; if (moveMode || (sel && sel.kind === "fleet")) draw(); }
  });
  c.addEventListener("pointerup", (e) => {
    const d = drag; drag = null;
    if (!S || moved || !d) return;
    const hex = screenToHex(e.clientX, e.clientY);
    if (!S.hexes[hex]) return;
    if (d.button === 2 || moveMode) { orderMove(hex); return; }
    clickHex(hex);
  });
  c.addEventListener("contextmenu", (e) => e.preventDefault());
  c.addEventListener("wheel", (e) => { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
  new ResizeObserver(() => draw()).observe(c);
}
function zoomBy(f) { view.zoom = Math.max(0.35, Math.min(2.6, view.zoom * f)); draw(); }
function clickHex(hex) {
  const me = player(S).id;
  const fl = fleetsAt(S, hex).filter((f) => seesFleet(S, player(S), f) || (f.owner === "wardens" && f.ships.some((x) => ((x.type === "watcher" || x.type === "node") && (player(S).foundW || {})[f.id]) || (x.type === "heart" && player(S).explored[hex]))));
  const sid = S.sysAt[hex];
  // Click again on a hex with both: alternate between the fleet and the system.
  const mine = fl.filter((f) => f.owner === me);
  if (mine.length && !(sel && sel.kind === "fleet" && mine.some((f) => f.id === sel.id) && sid)) {
    const i = sel && sel.kind === "fleet" ? mine.findIndex((f) => f.id === sel.id) : -1;
    select({ kind: "fleet", id: mine[(i + 1) % mine.length].id });
  } else if (sid && player(S).explored[hex]) select({ kind: "system", id: sid });
  else if (fl.length) select({ kind: "fleet", id: fl[0].id });
  else if (fieldAt(S, hex) && player(S).explored[hex]) select({ kind: "field", hex });
  else { sel = null; renderPanel(); draw(); }
}
function select(x) { sel = x; moveMode = false; tab = "selected"; renderTabs(); renderPanel(); $("panel").scrollTop = 0; draw(); }
function orderMove(hex) {
  if (!sel || sel.kind !== "fleet") return;
  const f = S.fleets[sel.id];
  if (!f || f.owner !== player(S).id) return;
  f.explore = false;   // a move of your own ends the standing order to explore
  const r = setDestination(S, f.id, hex);
  moveMode = false;
  if (!r.error && f.ships.some((x) => x.type === "scout") && S.tutorial) S.tutorial.scouted = true;
  if (r.error) toast(r.error, true); else if (hex !== f.at) toast(`On course: ${r.turns} turn${r.turns === 1 ? "" : "s"}.`);
  save(); renderPanel(); renderSteps(); draw(); renderCoach();
}

function territory() { return territoryOf(S); }   // game.js: within 2 of a colony, 1 of an outpost (the Kel's old colonies farther)
// ---------- music: tracks from the table server's dominion/ folder, by mood ----------
// The mood follows the game: exploration in peacetime, war while you're at war with a power, crisis once the
// Wardens are awake. A track's mood is its tracks.json "mood", or the first word of its file name ("war - 01.mp3");
// anything else plays in any mood. The main theme ("theme - ….mp3") plays once when the game first starts up, on the
// title screen or in a new game's first turn, and plays through to its end before the game's mood takes over. Tracks play one after another, shuffled; a change of mood fades to the next.
const MUSIC_SERVER = "__MUSIC_SERVER__";
const MUSIC_MOODS = { theme: "Main theme", exploration: "Exploration", war: "War", crisis: "Crisis" };
const music = { tracks: null, loading: false, audio: null, mood: null, current: null, played: [], error: null, started: false,
  prefs: (() => { try { return { on: true, volume: 0.4, pauses: true, ...(JSON.parse(localStorage.getItem("dominion.music.v1")) || {}) }; } catch { return { on: true, volume: 0.4, pauses: true }; } })() };
/** Pauses between tracks (the Menu's "Pauses between tracks"): a quiet stretch of this many seconds, at random. */
const MUSIC_PAUSE = [25, 70];
const savePrefs = () => { try { localStorage.setItem("dominion.music.v1", JSON.stringify(music.prefs)); } catch {} };
const moodOf = (t) => { const m = String(t.mood || "").toLowerCase(), w = t.file.toLowerCase().split(/[\s._-]+/)[0]; return MUSIC_MOODS[m] ? m : MUSIC_MOODS[w] ? w : null; };
/** What the game calls for now. */
function gameMood() {
  // The main theme, once a visit: at the start, while there's a theme to play.
  const hasTheme = (music.tracks || []).some((t) => t.moodKey === "theme");
  if (hasTheme && !music.themeDone && (music.intro || !S || S.turn <= 1 || document.getElementById("sg-first") || document.getElementById("ng-start"))) return "theme";   // and always with the intro
  if (!S) return "exploration";
  const c = crisisState(S); if (c && c.stage === "awake") return "crisis";
  const me = player(S);
  return S.factions.some((F) => F.id !== me.id && F.alive && atWar(S, me.id, F.id)) ? "war" : "exploration";
}
async function loadMusic() {
  if (music.tracks || music.loading || !/^https:\/\//.test(MUSIC_SERVER)) { if (!/^https:\/\//.test(MUSIC_SERVER)) music.error = "No music server is set up."; return; }
  music.loading = true;
  try {
    const r = await fetch(`${MUSIC_SERVER}/api/music?folder=dominion`); const b = await r.json();
    music.tracks = (b.tracks || []).map((t) => ({ ...t, moodKey: moodOf(t) }));
    if (!music.tracks.length) music.error = "No tracks yet: upload them to the dominion folder of the music bucket.";
  } catch { music.error = "The music server couldn't be reached."; music.tracks = []; }
  music.loading = false; musicUpdate();
}
/** A track for this mood: ones of that mood (or with none), not the one just played, least recently played first. */
function pickTrack(mood) {
  const all = music.tracks || []; if (!all.length) return null;
  // A mood's own tracks, and the interludes (tracks with no mood), which suit any of them.
  let pool = all.filter((t) => t.moodKey === mood || (!t.moodKey && mood !== "theme")); if (!pool.length) pool = all.filter((t) => !t.moodKey); if (!pool.length) pool = all.filter((t) => t.moodKey !== "theme"); if (!pool.length) pool = all;
  const fresh = pool.filter((t) => !music.played.includes(t.file)); const from = fresh.length ? fresh : pool.filter((t) => t !== music.current) .length ? pool.filter((t) => t !== music.current) : pool;
  if (!fresh.length) music.played = music.played.filter((f) => !pool.some((t) => t.file === f));
  return from[Math.floor(Math.random() * from.length)];
}
function fade(a, to, ms, done) {
  const from = a.volume, t0 = performance.now();
  const step = (now) => { const k = Math.min(1, (now - t0) / ms); a.volume = Math.max(0, Math.min(1, from + (to - from) * k)); if (k < 1) requestAnimationFrame(step); else if (done) done(); };
  requestAnimationFrame(step);
}
/** Start an audio element and fade it in. Only a browser's "needs a click first" refusal stops the music; a failed
 * load is the error handler's to deal with, and an interrupted start (a quick change of track) is nothing. */
function startAudio(a) {
  a.play().then(() => { if (music.audio === a) { music.fails = 0; fade(a, music.prefs.volume, 2500); renderMusicNow(); } })
    .catch((e) => { if (e && e.name === "NotAllowedError") music.started = false; });
}
function playTrack(t) {
  if (music.resting) { clearTimeout(music.resting); music.resting = null; music.restUntil = 0; }
  const old = music.audio, a = new Audio(t.src); a.volume = 0; a.preload = "auto";
  // Extended play: a track marked "loop" loops until the game's mood changes; "repeat": n plays it n times in a row;
  // and the Menu's Loop this track keeps the current one going. The browser loops it seamlessly.
  music.loopNow = false; a.plays = 1; a.last = 0;
  a.loop = !!((t.loop && t.moodKey !== "theme") || (t.repeat && t.repeat > 1));   // the main theme ends, so the game's mood can begin
  a.addEventListener("timeupdate", () => {
    if (a.currentTime + 1 < a.last) { a.plays++; renderMusicNow(); if (!(t.loop && t.moodKey !== "theme") && !music.loopNow && t.repeat && a.plays >= t.repeat) a.loop = false; }
    a.last = a.currentTime;
  });
  a.addEventListener("ended", () => {
    if (music.audio !== a) return;
    if (t.moodKey === "theme") { music.themeDone = true; music.mood = gameMood(); }
    // A quiet stretch before the next track (not after the theme): the soundtrack breathes, and goes further.
    if (music.prefs.pauses && t.moodKey !== "theme") {
      const secs = MUSIC_PAUSE[0] + Math.random() * (MUSIC_PAUSE[1] - MUSIC_PAUSE[0]);
      music.restUntil = Date.now() + secs * 1000; renderMusicNow();
      music.resting = setTimeout(() => { music.resting = null; music.restUntil = 0; if (music.audio === a && music.prefs.on) playTrack(pickTrack(music.mood) || t); }, secs * 1000);
      return;
    }
    playTrack(pickTrack(music.mood) || t);
  });
  // A track that won't load: its copy on the music server, then the next track; after several in a row, stop and say so.
  const failed = (why) => {
    if (music.audio !== a || a.failedOnce === a.src) return; a.failedOnce = a.src;
    logError("music", new Error(`${why}: ${t.title || t.file} (${a.src})${a.error ? `, media error ${a.error.code}` : ""}`));
    if (t.via && a.src !== t.via) { a.src = t.via; a.load(); startAudio(a); return; }
    music.played.push(t.file); music.fails = (music.fails || 0) + 1;
    if (music.fails >= 4) { music.error = "The music couldn't be played (several tracks failed to load). Menu → Next track tries again."; music.audio = null; music.fails = 0; music.gaveUp = true; renderMusicNow(); return; }
    const n = pickTrack(music.mood); if (n && n !== t) playTrack(n);
  };
  a.addEventListener("error", () => failed("didn't load"));
  // Stalled: nothing played 20 seconds after starting (and not paused): treat it as a failed load.
  setTimeout(() => { if (music.audio === a && !a.paused && a.currentTime === 0 && a.readyState < 3) failed("stalled"); }, 20000);
  music.audio = a; music.current = t; music.played.push(t.file); music.error = null;
  if (document.getElementById("m-music-loop")) document.getElementById("m-music-loop").checked = false;
  startAudio(a);
  if (old) fade(old, 0, 2000, () => { old.pause(); });
}
/** Keep the music in step with the game and the settings: call it on any change (after a turn, on a toggle). */
function musicUpdate() {
  if (!music.prefs.on) { if (music.audio) { const a = music.audio; music.audio = null; fade(a, 0, 800, () => a.pause()); } renderMusicNow(); return; }
  if (!music.started) return;   // the browser plays sound only after the player has clicked something
  if (music.gaveUp || music.hold) { renderMusicNow(); return; }   // (hold: the intro video has the sound)   // tracks kept failing: wait for Next track, or the ♪ button
  if (!music.tracks) { loadMusic(); return; }
  const mood = gameMood();
  // The main theme plays through to its end; the game's mood waits for it.
  const themePlaying = music.audio && music.current && music.current.moodKey === "theme" && !music.audio.ended;
  if (!themePlaying && (mood !== music.mood || !music.audio)) { music.mood = mood; const t = pickTrack(mood); if (t) playTrack(t); }
  renderMusicNow();
}
installPeopleArt(MUSIC_SERVER, PEOPLE_CLIP);   // painted portraits, if any are in the bucket
function musicStart() { if (music.started) return; music.started = true; musicUpdate(); }
document.addEventListener("pointerdown", musicStart, { once: false });
document.addEventListener("keydown", musicStart, { once: false });
function renderMusicNow() {
  const b = document.getElementById("music-btn"); if (b) { b.textContent = music.prefs.on ? "♪" : "♪̸"; b.title = music.prefs.on ? `Music on${music.current ? `: ${music.current.title}` : ""} (click to mute)` : "Music off (click to play)"; b.classList.toggle("off", !music.prefs.on); }
  const n = document.getElementById("m-music-now"); if (n) n.textContent = musicStatus();
}
const musicStatus = () => {
  if (!music.prefs.on) return "Music is off."; if (music.error) return music.error;
  const t = music.current, a = music.audio; if (!t) return music.loading ? "Loading the music…" : "The music starts when you click.";
  if (music.restUntil > Date.now()) return `A pause between tracks: the next in about ${Math.max(1, Math.round((music.restUntil - Date.now()) / 1000))} seconds.`;
  const ext = music.loopNow || t.loop ? " · looping" : t.repeat > 1 && a ? ` · play ${Math.min(a.plays, t.repeat)} of ${t.repeat}` : "";
  return `Now playing: ${t.title}${t.moodKey ? ` (${MUSIC_MOODS[t.moodKey]})` : ""}${ext}.`;
};
function musicMenuHTML() {
  return `<div class="music-box"><h3>Music</h3><label class="small check-line"><input type="checkbox" id="m-music-on" ${music.prefs.on ? "checked" : ""}> Play music</label>
    <label class="small">Volume <input type="range" id="m-music-vol" min="0" max="1" step="0.05" value="${music.prefs.volume}"></label>
    <div class="btn-row"><button class="btn small" id="m-music-skip">Next track</button><label class="small check-line" style="margin:0"><input type="checkbox" id="m-music-loop" ${music.loopNow ? "checked" : ""}> Loop this track</label></div>
    <label class="small check-line"><input type="checkbox" id="m-music-pauses" ${music.prefs.pauses ? "checked" : ""}> Pauses between tracks (a quiet half-minute or so)</label>
    <p class="small muted" id="m-music-now">${esc(musicStatus())}</p>
    <p class="small muted">The mood follows the game: the main theme at the start, exploration in peacetime, war while you're at war, the crisis when the Wardens wake.</p></div>`;
}
function bindMusicMenu() {
  if (!$("m-music-on")) return;
  $("m-music-on").onchange = () => { music.prefs.on = $("m-music-on").checked; savePrefs(); music.started = true; musicUpdate(); };
  $("m-music-loop").onchange = () => { music.loopNow = $("m-music-loop").checked; if (music.audio) music.audio.loop = music.loopNow || !!(music.current && (music.current.loop || (music.current.repeat > 1 && music.audio.plays < music.current.repeat))); renderMusicNow(); };
  $("m-music-pauses").onchange = () => { music.prefs.pauses = $("m-music-pauses").checked; savePrefs(); };
  $("m-music-vol").oninput = () => { music.prefs.volume = +$("m-music-vol").value; savePrefs(); if (music.audio) music.audio.volume = music.prefs.volume; };
  $("m-music-skip").onclick = () => { music.started = true; music.gaveUp = false; if (!music.prefs.on) { music.prefs.on = true; savePrefs(); $("m-music-on").checked = true; } const t = pickTrack(gameMood()); if (t) { if (music.current && music.current.moodKey === "theme") music.themeDone = true; music.mood = gameMood(); playTrack(pickTrack(music.mood) || t); } else musicUpdate(); };
}

// ---------- ship outlines ----------
const SHIP_PATHS = {};
/** The biggest ship in a fleet: what the map draws for it. */
const flagship = (f) => f.ships.reduce((a, x) => (!a || SHIPS[x.type].cost > SHIPS[a].cost ? x.type : a), null) || "frigate";
function drawShip(ctx, kind, x, y, angle, scale, color, ring, fid) {
  const pk = (fid || "") + ":" + kind, p = SHIP_PATHS[pk] || (SHIP_PATHS[pk] = new Path2D(shipShape(fid, kind)));
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);
  ctx.lineJoin = "round"; ctx.lineWidth = (ring ? 3.6 : 2.8) / scale; ctx.strokeStyle = ring || "rgba(3,5,10,.85)"; ctx.stroke(p);
  ctx.globalAlpha = 0.35; ctx.fillStyle = color; ctx.fill(p); ctx.globalAlpha = 1;
  ctx.lineWidth = 1.4 / scale; ctx.strokeStyle = color; ctx.stroke(p);
  ctx.restore();
}
/** The same outline as a little SVG, for the panels. */
const shipSVG = (kind, color, px = 26, fid) => `<svg width="${px}" height="${px}" viewBox="-13.5 -13.5 27 27" style="vertical-align:middle;flex:none" aria-hidden="true"><path d="${shipShape(fid, kind)}" fill="${color}" fill-opacity=".25" stroke="${color}" stroke-width=".9" stroke-linejoin="round"/></svg>`;
function hexPath(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) { const a = (Math.PI / 180) * (60 * i - 30); const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.closePath();
}
let stars = null;
function draw() {
  const c = canvas(); if (!c || !S) return;
  const dpr = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  const ctx = c.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#05070d"; ctx.fillRect(0, 0, W, H);
  if (!stars) { stars = Array.from({ length: 260 }, () => [Math.random(), Math.random(), Math.random()]); }
  for (const [sx, sy, b] of stars) { ctx.fillStyle = `rgba(200,210,255,${0.15 + b * 0.5})`; ctx.fillRect(sx * W, sy * H, b > 0.85 ? 2 : 1, b > 0.85 ? 2 : 1); }
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(view.zoom, view.zoom); ctx.translate(-view.x, -view.y);
  const me = player(S), size = view.size, own = territory();
  const colorOf = (fid) => faction(S, fid).color;
  // Hexes.
  for (const [k, h] of Object.entries(S.hexes)) {
    const { x, y } = toPixel(k, size);
    const explored = me.explored[k], visible = me.visible[k];
    hexPath(ctx, x, y, size - 0.5);
    if (!explored) { ctx.fillStyle = "#0a0d16"; ctx.fill(); ctx.strokeStyle = "rgba(90,110,160,.08)"; ctx.stroke(); continue; }
    ctx.fillStyle = h.terrain === "nebula" ? "rgba(120,70,160,.32)" : h.terrain === "rift" ? "rgba(150,30,30,.45)" : "rgba(30,40,70,.35)";
    ctx.fill();
    if (h.sealed) { ctx.fillStyle = "rgba(90,200,220,.13)"; ctx.fill(); }
    if (own[k]) { ctx.fillStyle = colorOf(own[k].owner) + (visible ? "33" : "22"); ctx.fill(); }
    if (!visible) { ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fill(); }
    ctx.strokeStyle = h.terrain === "rift" ? "rgba(220,70,60,.6)" : "rgba(120,140,200,.16)"; ctx.lineWidth = 1; ctx.stroke();
    if (h.terrain === "rift") { ctx.strokeStyle = "rgba(255,120,90,.55)"; ctx.beginPath(); ctx.moveTo(x - size * 0.5, y - size * 0.2); ctx.lineTo(x - size * 0.1, y + size * 0.15); ctx.lineTo(x + size * 0.15, y - size * 0.15); ctx.lineTo(x + size * 0.5, y + size * 0.2); ctx.stroke(); }
  }
  // Mining fields you've charted: asteroids (ore), a gas cloud (fuel), crystal (exotics).
  for (const [k, fd] of Object.entries(S.fields || {})) {
    if (!me.explored[k]) continue;
    const { x, y } = toPixel(k, size), r = size * 0.5;
    if (fd.kind === "gas") { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "rgba(120,220,170,.55)"); g.addColorStop(1, "rgba(120,220,170,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.fillStyle = fd.kind === "crystal" ? "rgba(200,140,255,.85)" : "rgba(190,170,140,.85)";
      for (let i = 0; i < 6; i++) { const a = i * 1.9 + 0.5, d = r * (0.25 + (i % 3) * 0.25), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, q = size * (fd.kind === "crystal" ? 0.07 : 0.09) * (1 + (i % 2));
        ctx.beginPath(); if (fd.kind === "crystal") { ctx.moveTo(px, py - q * 1.6); ctx.lineTo(px + q, py); ctx.lineTo(px, py + q * 1.6); ctx.lineTo(px - q, py); } else ctx.arc(px, py, q, 0, Math.PI * 2); ctx.fill(); } }
  }
  // Corridors between systems you know.
  ctx.lineWidth = 2.2;
  for (const [a, b] of S.corridors) {
    const A = S.systems[a], B = S.systems[b];
    if (!me.explored[A.at] || !me.explored[B.at]) continue;
    const p = toPixel(A.at, size), q = toPixel(B.at, size);
    ctx.strokeStyle = "rgba(110,200,230,.28)"; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
  }
  // A corridor failing (red), and collapsed ones not yet charted around (faint red, dotted).
  const cs = collapseState(S);
  if (cs) for (const [x, failing] of [...(cs.coming ? [[cs.coming, true]] : []), ...cs.breaks.map((b) => [b, false])]) {
    const A = S.systems[x.a], B = S.systems[x.b]; if (!A || !B || !me.explored[A.at] || !me.explored[B.at]) continue;
    const p = toPixel(A.at, size), q = toPixel(B.at, size);
    ctx.strokeStyle = failing ? "rgba(255,110,90,.75)" : "rgba(255,110,90,.3)"; ctx.setLineDash(failing ? [6, 5] : [2, 6]);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
  }
  ctx.setLineDash([]);
  // Systems.
  for (const sys of Object.values(S.systems)) {
    if (!me.explored[sys.at]) continue;
    const { x, y } = toPixel(sys.at, size), w = WORLDS[sys.world], r = 5 + sys.size * 1.6;
    ctx.fillStyle = w.color; ctx.beginPath(); if (sys.deep) ctx.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6); else ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    if (sys.colony) {
      ctx.strokeStyle = colorOf(sys.colony.owner); ctx.lineWidth = sys.colony.kind === "colony" ? 3 : 2;
      ctx.setLineDash(sys.colony.kind === "outpost" ? [3, 3] : []);
      ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      if (sys.colony.capital) { ctx.fillStyle = colorOf(sys.colony.owner); ctx.beginPath(); ctx.moveTo(x, y - r - 13); ctx.lineTo(x + 5, y - r - 6); ctx.lineTo(x - 5, y - r - 6); ctx.closePath(); ctx.fill(); }
    }
    if (sys.exotics) { ctx.fillStyle = "#e9c7ff"; ctx.beginPath(); ctx.moveTo(x + r + 6, y - 4); ctx.lineTo(x + r + 9, y); ctx.lineTo(x + r + 6, y + 4); ctx.lineTo(x + r + 3, y); ctx.closePath(); ctx.fill(); }
    if (Object.values(S.fleets).some((f) => f.owner === "wardens" && f.at === sys.at && f.ships.some((x) => x.type === "node"))) { ctx.strokeStyle = colorOf("wardens"); ctx.lineWidth = 2; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.arc(x, y, r + 12, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); if (view.zoom > 0.45) { ctx.fillStyle = colorOf("wardens"); ctx.font = "bold 9px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillText("NODE", x, y + r + 24); ctx.textAlign = "left"; } }
    if (engineHeld(S) && engineHeld(S).sys === sys.id) { ctx.strokeStyle = "#ffd36b"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 9, 0, Math.PI * 2); ctx.stroke(); if (view.zoom > 0.45) { ctx.fillStyle = "#ffd36b"; ctx.font = "bold 10px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillText("ENGINE", x, y - r - 16); ctx.textAlign = "left"; } }
    if ((sys.relic && sys.relicLost && me.explored[sys.at]) || Object.values(S.relics || {}).some((r) => r.at === sys.id)) { ctx.fillStyle = "#ffd36b"; ctx.font = "bold 12px system-ui, sans-serif"; ctx.fillText("♦", x - r - 11, y - r - 2); }
    if (sys.anomaly) { ctx.fillStyle = "#9fd8ff"; ctx.font = "bold 12px system-ui, sans-serif"; ctx.fillText("✦", x + r + 2, y + r + 9); }
    if (sys.site) { ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.strokeStyle = "rgba(240,200,90,.85)"; ctx.lineWidth = 1.6; ctx.setLineDash([2, 3]); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "#f0c85a"; ctx.font = "bold 11px system-ui, sans-serif"; ctx.fillText({ shipyard: "⚒", listening: "◉", waystation: "⛽" }[sys.site] || "★", x - r - 13, y - r - 1); }
    if (sys.ruins) { ctx.fillStyle = "#ffd36b"; ctx.font = "bold 11px system-ui, sans-serif"; ctx.fillText("?", x - r - 10, y + 4); }
    if (view.zoom > 0.55) {
      ctx.font = `${sel && sel.id === sys.id ? "bold " : ""}11px system-ui, sans-serif`; ctx.textAlign = "center";
      ctx.fillStyle = sys.colony ? "#e8eefc" : "rgba(200,210,235,.7)"; ctx.fillText(sys.name, x, y + r + 15);
      if (sys.colony && sys.colony.kind === "colony" && (sys.colony.owner === me.id || me.visible[sys.at])) { ctx.fillStyle = "rgba(200,210,235,.75)"; ctx.font = "10px system-ui, sans-serif"; ctx.fillText(String(sys.colony.pop), x, y + 3.5); }
      ctx.textAlign = "left";
    }
  }
  // The selected fleet's course.
  const sf = sel && sel.kind === "fleet" && S.fleets[sel.id];
  if (sf && sf.owner === me.id) {
    let path = sf.path;
    if (moveMode && hoverHex && S.hexes[hoverHex]) path = findPath(S, sf.owner, sf.at, hoverHex) || [];
    if (path.length) {
      const stops = turnStops(S, sf, path);
      ctx.strokeStyle = moveMode ? "rgba(255,230,140,.85)" : "rgba(140,230,255,.85)"; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
      ctx.beginPath(); let p = toPixel(sf.at, size); ctx.moveTo(p.x, p.y);
      for (const st of path) { p = toPixel(st.hex, size); ctx.lineTo(p.x, p.y); }
      ctx.stroke(); ctx.setLineDash([]);
      // Where it will be at the end of each turn: a numbered dot (the last is the arrival).
      ctx.font = "bold 10px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      stops.forEach((idx, n) => { if (idx < 0) return; const q = toPixel(path[idx].hex, size), last = n === stops.length - 1;
        ctx.beginPath(); ctx.arc(q.x, q.y, last ? 8 : 6.5, 0, Math.PI * 2); ctx.fillStyle = last ? ctx.strokeStyle : "rgba(10,14,24,.85)"; ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = last ? "#0a0e18" : ctx.strokeStyle; ctx.fillText(String(n + 1), q.x, q.y + 0.5); });
      ctx.textAlign = "start"; ctx.textBaseline = "alphabetic"; ctx.lineWidth = 2;
      ctx.fillStyle = ctx.strokeStyle; ctx.font = "bold 11px system-ui, sans-serif";
      ctx.fillText(`${stops.length} turn${stops.length === 1 ? "" : "s"}`, p.x + 11, p.y - 10);
    }
  }
  // Fleets you can see.
  const byHex = {};
  // Watchers and Nodes never move: once found, they stay on your map (the Heart, once charted).
  const fixedWarden = (f) => f.owner === "wardens" && f.ships.some((x) => ((x.type === "watcher" || x.type === "node") && (me.foundW || {})[f.id]) || (x.type === "heart" && me.explored[f.at]));
  for (const f of Object.values(S.fleets)) if (seesFleet(S, me, f) || fixedWarden(f)) (byHex[f.at] = byHex[f.at] || []).push(f);
  for (const [hex, list] of Object.entries(byHex)) {
    const { x, y } = toPixel(hex, size);
    list.forEach((f, i) => {
      const fx = x - 11 + i * 13, fy = y - 15;
      const war = f.owner !== me.id && atWar(S, me.id, f.owner);
      // The fleet's outline: its biggest ship, pointing where it's going.
      const ring = sel && sel.id === f.id ? "#fff6b0" : war ? "#ff6b5b" : null;
      const to = f.path.length ? toPixel(f.path[0].hex, size) : null, angle = to ? Math.atan2(to.y - y, to.x - x) : 0;
      if (cloaked(f, S)) ctx.globalAlpha = 0.5;   // cloaked: shown faded (yours, or one you've detected)
      drawShip(ctx, flagship(f), fx, fy, angle, 0.62, colorOf(f.owner), ring, f.owner);
      ctx.globalAlpha = 1;
      if (f.ships.length > 1 && view.zoom > 0.5) { ctx.fillStyle = "#fff"; ctx.font = "bold 9px system-ui, sans-serif"; ctx.fillText(String(f.ships.length), fx + 7, fy - 6); }
    });
  }
  // Rifts with a Watcher's signal from them that you haven't traced yet: outlined, explored or not, and labelled.
  { const c = S.crisis && ["quiet", "stirring"].includes(S.crisis.stage) ? crisisState(S) : null;
    const zs = c ? [...new Map((c.watcherList || []).filter((w) => !(me.foundW || {})[w.id] && w.rift).map((w) => [w.rift.id, w.rift.id])).values()] : [];
    for (const z of riftZones(S).filter((x) => zs.includes(x.id))) {
      ctx.strokeStyle = "rgba(255,190,90,.9)"; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
      for (const k of z.hexes) { const { x, y } = toPixel(k, size); hexPath(ctx, x, y, size - 2); if (!me.explored[k]) { ctx.fillStyle = "rgba(150,30,30,.35)"; ctx.fill(); } ctx.stroke(); }
      ctx.setLineDash([]);
      if (view.zoom > 0.4) { const { x, y } = toPixel(z.center, size); ctx.fillStyle = "#ffbe5a"; ctx.font = "bold 10px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillText("SIGNAL", x, y - size * 0.95); ctx.textAlign = "left"; }
    } }
  // Watchers and Nodes: a dashed ring and their name, so they're easy to find.
  for (const f of Object.values(S.fleets)) {
    if (f.owner !== "wardens" || !(seesFleet(S, me, f) || (me.foundW || {})[f.id])) continue; const kind = f.ships.find((x) => x.type === "watcher" || x.type === "node"); if (!kind) continue;
    const { x, y } = toPixel(f.at, size); ctx.beginPath(); ctx.arc(x, y, size * 0.8, 0, Math.PI * 2); ctx.strokeStyle = colorOf("wardens"); ctx.lineWidth = 1.8; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);
    if (view.zoom > 0.45) { ctx.fillStyle = colorOf("wardens"); ctx.font = "bold 9px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillText(kind.type === "node" ? "NODE" : "WATCHER", x, y + size * 0.8 + 10); ctx.textAlign = "left"; }
  }
  // The Heart of the Wardens, once it's woken: a ring of their colour round its hex.
  const cr = S.crisis && S.crisis.stage === "awake" && S.crisis.heart;
  if (cr && me.explored[cr]) { const { x, y } = toPixel(cr, size); ctx.beginPath(); ctx.arc(x, y, size * 0.92, 0, Math.PI * 2); ctx.strokeStyle = colorOf("wardens"); ctx.lineWidth = 2.5; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);
    if (view.zoom > 0.45) { ctx.fillStyle = colorOf("wardens"); ctx.font = "bold 10px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillText("THE HEART", x, y + size * 0.92 + 11); ctx.textAlign = "left"; } }
  // Hover and selection rings.
  if (sel && sel.kind === "system") { const { x, y } = toPixel(S.systems[sel.id].at, size); hexPath(ctx, x, y, size - 1); ctx.strokeStyle = "#fff6b0"; ctx.lineWidth = 2; ctx.stroke(); }
  if (moveMode && hoverHex && S.hexes[hoverHex]) { const { x, y } = toPixel(hoverHex, size); hexPath(ctx, x, y, size - 1); ctx.strokeStyle = "rgba(255,230,140,.9)"; ctx.lineWidth = 2; ctx.stroke(); }
  ctx.restore();
}

// ---------- the bar and the panels ----------
function renderAll() { renderBar(); renderTabs(); renderPanel(); renderSteps(); draw(); renderCoach(); renderWardenBar(); }
/** Whether there's anything about the Wardens the player could tell anyone. */
const intelAny = () => { const me = player(S); return S.factions.some((F) => F.alive && F.id !== me.id && me.met[F.id] && wardenIntel(S, me.id, F.id).length); };
/** While the Wardens are about: a bar over the map, with what's attacking your worlds and the call to arms at hand. */
let watcherIdx = -1, riftIdx = -1;
/** The Warden bar folds away (× on it, or after sending a scout) until something new happens: it comes back when its
 * "signature" (what it reports) changes. Folded, it's a small tab that opens it again. */
const barFolded = (sig) => !!(S.ui && S.ui.wbFold === sig);
const foldBar = (sig) => { S.ui = S.ui || {}; S.ui.wbFold = sig; save(); renderWardenBar(); };
const unfoldBar = () => { if (S.ui) delete S.ui.wbFold; save(); renderWardenBar(); };
function foldedTab(el, label) {
  el.classList.add("folded"); el.hidden = false;
  el.innerHTML = `<button class="wb-tab" id="wb-open" title="Show the Wardens' news again"><span class="pulse" aria-hidden="true"></span>${label}</button>`;
  $("wb-open").onclick = unfoldBar;
}
/** Send a scout to each rift with an unfound Watcher's signal that none of yours is already searching. */
function scoutTheRifts(rifts) {
  const me = player(S), busy = new Set(fleetsOf(S, me.id).filter((f) => f.riftSearch !== undefined && f.path.length).map((f) => f.riftSearch));
  const todo = rifts.filter((z) => !busy.has(z.id)); if (!todo.length) { toast("Your scouts are already on their way to every rift with a signal."); return; }
  const sent = [], err = [];
  for (const z of todo) { const r = sendScoutToRift(S, me.id, z.id); if (r.ok) { const n = turnStops(S, S.fleets[r.fleet]).length; sent.push(`${z.name} (${n} turn${n === 1 ? "" : "s"})`); } else err.push(r.error); }
  if (sent.length) { toast(`Scout${sent.length > 1 ? "s" : ""} sent to the rift${sent.length > 1 ? "s" : ""} near ${sent.join(", ")}.`); const f = fleetsOf(S, me.id).find((x) => x.riftSearch === todo[0].id); if (f) { select({ kind: "fleet", id: f.id }); centerOn(f.at); } }
  else toast(err[0], true);
  save(); renderAll();
}
function renderWardenBar() {
  const el = $("warden-bar"); if (!el) return;
  const K = S && S.crisis, c = S && crisisState(S);
  if (c && ["signs", "stirring"].includes(c.stage) && !S.winner) {
    // The Signs: the probes in sight (and what they're scanning), the Watchers, and how long the warnings have run.
    const me = player(S), probes = Object.values(S.fleets).filter((f) => f.owner === "wardens" && seesFleet(S, me, f) && f.ships.some((x) => x.type === "probe"));
    const foundW = (c.watcherList || []).filter((w) => (me.foundW || {})[w.id]);   // only the ones found
    const lostR = [...new Map((c.watcherList || []).filter((w) => !(me.foundW || {})[w.id] && w.rift).map((w) => [w.rift.id, w.rift])).values()];   // the rifts the others' signals come from
    const scanning = probes.map((f) => f.probe && f.probe.target && S.systems[f.probe.target]).filter((x) => x && x.colony && x.colony.owner === me.id && distance(x.at, probes[0].at) <= 3);
    if (!probes.length && !c.watchers && c.stage === "signs") { el.hidden = true; return; }
    const sig = `${c.stage}|${c.watchers}|${foundW.length}|${probes.length}|${lostR.map((z) => z.id).join(",")}`;
    el.classList.add("calm");
    if (barFolded(sig)) { foldedTab(el, c.stage === "stirring" ? "The Wardens are stirring" : "The Signs"); return; }
    el.classList.remove("folded");
    el.innerHTML = `<span class="pulse" aria-hidden="true"></span><span><b>${c.stage === "stirring" ? "The Wardens are stirring" : "The Signs"}.</b>${probes.length ? ` ${probes.length} Warden probe${probes.length === 1 ? "" : "s"} in sight${scanning.length ? `, scanning <b>${esc(scanning[0].name)}</b>` : ""}: only warships can catch them, and what they see, the Wardens will know.` : ""}${c.watchers ? ` ${c.watchers} Watcher${c.watchers === 1 ? "" : "s"}${foundW.length ? ` (${foundW.length} found)` : ""}.` : ""}${lostR.length ? ` Signal${lostR.length === 1 ? "" : "s"} from the rift${lostR.length === 1 ? "" : "s"} near <b>${lostR.map((z) => esc(z.name)).join(", ")}</b>: send a scout to find ${c.watchers - foundW.length === 1 ? "it" : "them"}.` : ""}${S.crisis.intel ? ` ${S.crisis.intel} probe${S.crisis.intel === 1 ? " has" : "s have"} got home.` : ""}</span>
      ${probes.length ? `<button class="btn small primary" id="wb-probe">Show the probe</button>` : ""}${intelAny() ? `<button class="btn small" id="wb-intel">Share what you know</button>` : ""}${lostR.length ? `<button class="btn small primary" id="wb-scout">Send a scout</button><button class="btn small" id="wb-rift">Show the rift${lostR.length > 1 ? "s" : ""}</button>` : ""}${foundW.length ? `<button class="btn small${probes.length || lostR.length ? "" : " primary"}" id="wb-watcher">Show the Watcher${foundW.length > 1 ? "s" : ""}</button>` : ""}<button class="btn small" id="wb-more">Details</button><button class="wb-x" id="wb-hide" title="Fold this away until there's news" aria-label="Fold away">×</button>`;
    el.hidden = false;
    $("wb-hide").onclick = () => foldBar(sig);
    // Each click shows the next Watcher.
    if ($("wb-rift")) $("wb-rift").onclick = () => { const i = (riftIdx = (riftIdx + 1) % lostR.length); centerOn(lostR[i].center); draw(); toast(`The rift near ${lostR[i].name}: a Watcher's signal comes from somewhere along it.`); };
    if ($("wb-scout")) $("wb-scout").onclick = () => { scoutTheRifts(lostR); foldBar(sig); };   // done what it asked: fold it away
    if ($("wb-watcher")) $("wb-watcher").onclick = () => { const L = foundW, i = (watcherIdx = (watcherIdx + 1) % L.length); centerOn(L[i].at); draw(); toast(`Watcher${L.length > 1 ? ` ${i + 1} of ${L.length}` : ""}: ${L[i].place}.`); };
    if ($("wb-probe")) $("wb-probe").onclick = () => { centerOn(probes[0].at); draw(); };
    if ($("wb-intel")) $("wb-intel").onclick = showIntelShare;
    $("wb-more").onclick = () => { tab = "objectives"; renderTabs(); renderPanel(); };
    return;
  }
  if (!c || !["awake", "dormant"].includes(c.stage) || S.winner) { el.hidden = true; return; }
  const me = player(S), threats = wardenThreats(S, me.id), A = K.coalition && !K.coalition.done && K.coalition.until > S.turn ? K.coalition : null;
  const near = threats.reduce((t, x) => t + x.n, 0), worlds = [...new Set(threats.map((x) => S.systems[x.world].name))];
  el.classList.toggle("calm", c.stage === "dormant" && !threats.length);
  const sig = `${c.stage}|${worlds.join(",")}|${A ? A.from : ""}|${c.nodes.length}`;
  if (barFolded(sig)) { foldedTab(el, c.stage === "dormant" ? "The Wardens (dormant)" : "The Wardens"); return; }
  el.classList.remove("folded");
  el.innerHTML = `<span class="pulse" aria-hidden="true"></span><span>${c.stage === "dormant" ? `<b>The Heart is broken</b>, but ${c.nodes.length} Node${c.nodes.length === 1 ? "" : "s"} stand${c.nodes.length === 1 ? "s" : ""}` : `<b>The Wardens are awake.</b> The Heart: ${Math.round(c.hull)} of ${c.max} hull`}${near ? ` · <b>${near} machine${near === 1 ? "" : "s"} at ${esc(worlds.slice(0, 2).join(", "))}${worlds.length > 2 ? "…" : ""}</b>` : ""}${A ? ` · coalition against ${esc(A.name)} until turn ${A.until}` : ""}</span>
    ${A ? "" : `<button class="btn small primary" id="wb-call">Call a coalition</button>`}${threats.length ? `<button class="btn small" id="wb-threat">Show the attack</button>` : ""}${c.heart ? `<button class="btn small" id="wb-heart">Show the Heart</button>` : ""}${intelAny() ? `<button class="btn small" id="wb-intel">Share what you know</button>` : ""}<button class="btn small" id="wb-more">Details</button><button class="wb-x" id="wb-hide" title="Fold this away until there's news" aria-label="Fold away">×</button>`;
  el.hidden = false;
  if ($("wb-call")) $("wb-call").onclick = () => { modal(`<h1>Call a coalition</h1>${coalitionHTML() || `<p>There's nothing in sight to call them against.</p>`}<div class="btn-row"><button class="btn" id="wb-close">Close</button></div>`); $("wb-close").onclick = closeModal;
    for (const b of document.querySelectorAll("#modal-body [data-coalition]")) b.onclick = () => { const hex = ($("co-target") || {}).value, r = callCoalition(S, player(S).id, hex, b.dataset.coalition === "pay"); if (r.error) toast(r.error, true); else { toast(`The coalition is called: ${r.members} power${r.members === 1 ? "" : "s"} send ${r.ships} ships${r.cost ? `, for ${r.cost} credits` : ""}.`); closeModal(); save(); renderAll(); } }; };
  if ($("wb-threat")) $("wb-threat").onclick = () => { const f = S.fleets[threats[0].fleet]; if (f) { centerOn(f.at); draw(); } };
  if ($("wb-heart")) $("wb-heart").onclick = () => { centerOn(c.heart); draw(); };
  if ($("wb-intel")) $("wb-intel").onclick = showIntelShare;
  $("wb-more").onclick = () => { tab = "objectives"; renderTabs(); renderPanel(); };
  $("wb-hide").onclick = () => foldBar(sig);
}
function renderBar() {
  const me = player(S), t = totals(S, me.id), R = me.research, tech = researchItem(S, me.id);
  $("bar-faction").innerHTML = `<span class="dot" style="background:${me.color}"></span>${esc(me.name)}`;
  $("bar-stats").innerHTML = [
    `<span title="Credits: income minus upkeep each turn"><b>Credits</b> ${fmt(me.credits)} <i class="${t.net < 0 ? "neg" : ""}">${signed(t.net)}</i></span>`,
    `<span title="Industry from all your worlds"><b>Industry</b> ${fmt(t.ind)}</span>`,
    `<span title="Research each turn"><b>Science</b> ${fmt(t.sci)}${tech ? ` → ${esc(tech.name)} ${Math.floor((R.progress / tech.cost) * 100)}%` : availableTechs(S, me.id).length || availableAdvances(S, me.id).length ? ` <i class="neg">pick research</i>` : ` <i>all researched</i>`}</span>`,
    `<span title="Exotics: for cruisers, dreadnoughts and great works"><b>Exotics</b> ${me.exotics} <i>${signed(Math.round((t.exo + miningIncome(S, me.id).exotics) * 10) / 10)}</i></span>`,
    usesReserve(me.id) ? `<span title="Fuel reserve: made by your colonies and (most) by fuel depots and stations, which also raise how much you can store. Fleets moving in supply, refuelling, filling tankers and burning hard draw on it; short of it, your fleets move slower and can't refuel."><b>Fuel</b> <span class="${fuelStock(S, me.id) < 10 ? "neg" : ""}">${fmt(fuelStock(S, me.id))}</span><small>/${fuelCap(S, me.id)}</small> <i>${signed(fuelIncome(S, me.id))}</i></span>` : "",
  ].join("");
  $("bar-turn").textContent = turnText();
  if ($("end-turn") && $("end-turn").textContent !== "Thinking…") $("end-turn").textContent = S.winner ? "Game over: see the result" : "End turn";
  const idle = idleThings().length; $("next").textContent = idle ? `Next (${idle})` : "Next"; $("next").title = "Idle fleets, and worlds with nothing to build (N)";
  if ($("end-turn").textContent !== "Thinking…") $("end-turn").disabled = false;   // (over: it shows the result)
}
function renderTabs() {
  const offers = S ? S.offers.filter((o) => o.to === player(S).id).length : 0;
  document.querySelectorAll("[data-tab]").forEach((b) => { b.setAttribute("aria-selected", String(b.dataset.tab === tab)); if (b.dataset.tab === "diplomacy") b.textContent = offers ? `Diplomacy (${offers})` : "Diplomacy"; });
}
function renderPanel() {
  const P = $("panel");
  if (tab === "objectives") P.innerHTML = objectivesHTML();
  else if (tab === "mission") P.innerHTML = missionHTML();
  else if (tab === "selected") P.innerHTML = sel ? (sel.kind === "fleet" ? fleetHTML() : sel.kind === "field" ? fieldHTML() : systemHTML()) : `<p class="muted">Select a world or a fleet on the map. Drag to pan, scroll or use the buttons to zoom. With a fleet selected, right-click a hex (or press <b>Move</b>) to send it there.</p>`;
  else if (tab === "empire") P.innerHTML = empireHTML();
  else if (tab === "research") P.innerHTML = researchHTML();
  else if (tab === "diplomacy") P.innerHTML = diplomacyHTML();
  else if (tab === "log") { P.innerHTML = logHTML(); P.scrollTop = P.scrollHeight; }
}
const bar = (v, max, color) => `<span class="meter"><span style="width:${Math.max(0, Math.min(100, (v / max) * 100))}%;background:${color || "var(--accent)"}"></span></span>`;
/** A world under siege: how long, what it costs it, and how far to its surrender. */
function siegeHTML(sys, mine) {
  const c = sys.colony; if (!c || !besieged(S, sys)) return "";
  if (gunsUp(sys)) return `<p class="small ${mine ? "" : "bad"}"><b>${mine ? "Enemy warships in orbit, but the guns still stand" : "Their guns still stand"}</b> (${c.defense} / ${gunsMax(S, c)} hull, no repairs while enemy warships hold the orbit). Until ${mine ? "they fall, the world" : "they fall, it"} isn't blockaded: full yields, trade and growth, and the siege clock hasn't started.${mine ? "" : " Each end-of-turn battle wears them down; once they're silent, the blockade starts and the troops can land."}</p>`;
  const n = c.siege || 0, nextHunger = SIEGE.starveEvery - (n % SIEGE.starveEvery);
  const fall = c.capital ? "A capital never surrenders." : c.kind === "colony"
    ? `It surrenders once the siege has lasted ${SIEGE.surrenderAfter} turns and hunger has brought it to ${SIEGE.surrenderPop} population or less${n >= SIEGE.surrenderAfter ? " (it's held out long enough: hunger is all that's left)" : ` (${SIEGE.surrenderAfter - n} more turn${SIEGE.surrenderAfter - n === 1 ? "" : "s"} at the least)`}.`
    : `It surrenders after ${SIEGE.surrenderAfter} turns.`;
  return `<p class="small ${mine ? "bad" : "good"}"><b>Under siege${n ? ` for ${n} turn${n === 1 ? "" : "s"}` : ""}.</b> ${mine ? "Enemy warships hold the orbit: break them, or it" : "Your warships hold the orbit: it"} makes half its industry and credits, grows nothing, trades with no one, can't repair its guns or launch what it builds${c.kind === "colony" ? `, and starves: the next population lost in ${nextHunger} turn${nextHunger === 1 ? "" : "s"}` : ""}. Its garrison is at ${Math.round(garrisonFactor(sys) * 100)}%. ${fall}</p>`;
}
/** A section that folds away: its <h3> becomes the summary line. Which ones are open is remembered (openFolds). */
const openFolds = new Set();
/** The short names the build chips use (the full name is in the chip's tooltip). */
const CHIP_NAMES = { colony: "Colony ship", outpost: "Outpost ship", transport: "Transport", tanker: "Tanker", torpedo: "Torpedo boat", stealth: "Stealth", miner: "Miner" };
const chipName = (o) => (o.kind === "ship" ? CHIP_NAMES[o.id] || SHIPS[o.id].name : BUILDINGS[o.id].name.replace(/^(Orbital|Deep-space|Planetary) /, "").replace(/^./, (c) => c.toUpperCase()));
function fold(key, html) {
  if (!html) return "";
  const m = html.match(/^\s*<h3>([\s\S]*?)<\/h3>/); if (!m) return html;
  return `<details class="fold" data-fold="${key}"${openFolds.has(key) ? " open" : ""}><summary>${m[1]}</summary>${html.slice(m[0].length)}</details>`;
}
function systemHTML() {
  const sys = S.systems[sel.id], me = player(S), w = WORLDS[sys.world], c = sys.colony;
  const mine = c && c.owner === me.id, seen = me.visible[sys.at];
  let h = `<h2>${esc(sys.name)}</h2><p class="muted">${sys.deep ? "A station in deep space: no world here, just the station" : `${esc(w.name)} world, size ${sys.size}`}${sys.rich !== 1 ? `, ${sys.rich > 1 ? "rich" : "poor"} in minerals` : ""}${sys.exotics ? ", <b class=\"exo\">exotics deposit</b>" : ""}${sys.ruins ? ", <b class=\"gold\">ancient ruins</b>" : ""}${sys.anomaly ? `, <b style="color:#9fd8ff">an anomaly: ${esc(sys.anomaly)}</b> (a scout that ends its turn here surveys it for about ${anomalyValue(S)} research)` : ""}.</p>`;
  { const rid = Object.keys(S.relics || {}).find((id) => S.relics[id].at === sys.id); if (rid && (mine || seen)) h += `<p class="small gold"><b>${esc(RELICS[rid].name)}</b> is kept here. ${esc(RELICS[rid].text)}${mine ? "" : " Take the world to take it."}</p>`; }
  if (sys.sector && SECTORS.kinds[sys.sector]) h += `<p class="small muted">In ${esc(SECTORS.kinds[sys.sector].name)}: ${esc(SECTORS.kinds[sys.sector].text)}</p>`;
  if (S.hexes[sys.at].sealed) h += `<p class="small ${canCrossSealed(S, me.id) ? "good" : "bad"}"><b>Sealed.</b> ${canCrossSealed(S, me.id) ? "Your Rift drives carry your ships in; no one else's can cross until a Rift beacon opens it." : `No ship of yours can cross into this sector: research Rift drives, or light a Rift beacon on a world of yours within ${SECTORS.beacon.range} hexes of it.`}</p>`;
  if (mine && beaconSites(S, me.id).some((o) => o.sys.id === sys.id)) { const B = SECTORS.beacon, ok = me.credits >= B.credits && me.exotics >= B.exotics;
    h += `<h3>Rift beacon</h3><p class="small muted" style="margin-top:-4px">A sealed sector lies within ${B.range} hexes. A beacon opens it to every power, with a corridor from here into it. You'd be first there, but not alone.</p><button class="btn" data-beacon ${ok ? "" : "disabled"}>Light a Rift beacon (${B.credits} credits, ${B.exotics} exotics)</button>`; }
  if (sys.site) { const K = SITES.kinds[sys.site], who = sys.colony ? sys.colony.owner : null;
    h += `<h3>Key site: ${esc(K.name)}</h3><p class="small ${who === me.id ? "good" : "muted"}" style="margin-top:-4px">${esc(K.text)} ${who === me.id ? "<b>It's yours.</b>" : who ? `Held by ${esc(faction(S, who).name)}${sitesFor(S, me.id, sys.site).includes(sys) ? " (your ally: you share it)" : ": take it, or ally with them"}.` : "No one holds it yet: claim it with a colony or an outpost."}</p>`; }
  if (sys.relic && sys.relicLost && me.explored[sys.at]) h += `<p class="small gold"><b>${esc(RELICS[sys.relic].name)}</b> lies in the ruins here: the first fleet to end its turn here recovers it.</p>`;
  if (mine && relicHeld(S, me.id, "shard")) { const r = S.relics.shard, ready = !r.ready || S.turn >= r.ready, tg = shardTargets(S, me.id, sys.id).sort((a, b) => distance(a.at, sys.at) - distance(b.at, sys.at));
    h += fold("shard", `<h3>The Gate Shard</h3>` + (ready ? (tg.length ? `<p class="small muted" style="margin-top:-4px">Open a new corridor from ${esc(sys.name)} to:</p><div class="opts">${tg.slice(0, 10).map((x) => `<button class="opt" data-shard="${x.id}"><b>${esc(x.name)}</b> <small>${distance(x.at, sys.at)} hexes</small></button>`).join("")}</div>` : `<p class="small muted">No explored system within 8 hexes left to link.</p>`) : `<p class="small muted">Spent until turn ${r.ready}.</p>`)); }
  { const E = engineHeld(S); if (E && E.sys === sys.id) h += `<p class="small gold"><b>The Corridor Engine stands here</b>, held by ${esc(faction(S, E.owner).name)} since turn ${E.built}${engineActive(S, E.owner) ? "" : " (its orbit is held: it gives nothing)"}. Take the world to take it; hold its orbit with its guns down and a barrage destroys it.</p>`; }
  if (!c) h += `<p>${w.outpostOnly ? "No one can live here, but an outpost can claim it." : w.needs && !has(S, me.id, w.needs) ? `Needs <b>${esc(TECHS.find((t) => t.id === w.needs).name)}</b> to settle; an outpost can claim it now.` : "Unclaimed. A colony ship can settle it."}</p>`;
  else if (!mine) h += `<p>Held by <b style="color:${faction(S, c.owner).color}">${esc(faction(S, c.owner).name)}</b>${c.kind === "outpost" ? " (outpost)" : seen ? `, population ${c.pop}${c.capital ? ", their capital" : ""}` : ""}.${seen && gunsMax(S, c) ? ` Orbital guns: ${c.defense} / ${gunsMax(S, c)} hull${c.buildings.battery ? `, an Orbital battery (${BATTERY.shots} shots of ${BATTERY.dmg} a round)` : ""}.` : ""}${seen ? siegeHTML(sys, false) : ""}</p>`;
  else if (c.kind === "outpost") h += `<p>Your outpost${sys.exotics ? ": +1 exotics a turn" : ""}. It extends your territory.</p>`
    + (() => { const o = outpostSales(S, sys); return o.blockaded ? `<p class="small bad"><b>Blockaded:</b> enemy warships in orbit, so it sells nothing.</p>`
      : `<p class="small"><b>Sales:</b> +${fmt(o.total)} credits a turn (${[`${OUTPOST_TRADE.base} base`, o.fuel && `fuel ${o.fuel}${sys.world === "gas" ? ", with the gas giant's volatiles" : ""}`, o.exotics && `exotics exports ${o.exotics}`].filter(Boolean).join(", ")})${c.buildings.depot || c.buildings.station ? `, and +${OUTPOST_TRADE.convoy} from each merchant convoy that refuels here` : ". A fuel depot or station would sell fuel"}.${c.depotCut > S.turn ? ` <b class="bad">The depot was raided: dry until turn ${c.depotCut}.</b>` : ""}</p>`; })()
    + (c.buildings.station && !c.buildings.depot ? `<p class="small good">Its station gives supply within ${supplyRange(S, me.id)} hexes, and fleets refuel here: no fuel depot needed.</p>` : c.buildings.depot ? `<p class="small good"><b>Fuel depot.</b> It gives supply within ${supplyRange(S, me.id)} hexes, fleets refuel here, and it adds ${FUEL.perDepot + (sys.world === "gas" ? FUEL.gas : 0)} fuel a turn to your reserve and ${FUEL.capPerDepot} to what you can store.</p>`
      : `<p class="small"><b>No fuel depot:</b> an outpost gives supply only with one. A depot also makes ${FUEL.perDepot + (sys.world === "gas" ? FUEL.gas : 0)} fuel a turn for your reserve and lets you store ${FUEL.capPerDepot} more.</p><button class="btn" data-depot ${me.credits < FUEL.depotCost ? "disabled" : ""}>Build a fuel depot (${FUEL.depotCost} credits)</button>`)
    + (gunsMax(S, c) ? `<p class="small">Orbital guns ${c.defense} / ${gunsMax(S, c)} hull.</p>` : "")
    + ["battery", "station"].filter((b) => c.buildings[b]).map((b) => `<p class="small good"><b>${esc(BUILDINGS[b].name)}.</b> ${esc(BUILDINGS[b].text)}</p>`).join("")
    + (() => { const o = outpostOptions(S, sys.id); const locked = ["battery", "station"].filter((b) => !c.buildings[b] && !o.some((x) => x.id === b));
      return (o.length ? `<p class="small muted" style="margin-bottom:4px">An outpost has no industry: buy these with credits.</p><div class="btn-row">${o.map((x) => `<button class="btn" data-obuy="${x.id}" ${me.credits < x.credits ? "disabled" : ""} title="${esc(BUILDINGS[x.id].text)}">Build ${/^[AEIOU]/.test(x.name) ? "an" : "a"} ${esc(x.name.toLowerCase())} (${x.credits} credits)</button>`).join("")}</div>` : "")
        + (locked.length ? `<p class="small muted">${locked.map((b) => `${esc(BUILDINGS[b].name)}: needs ${esc(TECHS.find((t) => t.id === BUILDINGS[b].needs).name)}`).join(" · ")}.</p>` : ""); })();
  else {
    const y = yields(S, sys), max = maxPop(S, sys);
    h += `<div class="kv"><span>Population</span><b>${c.pop} / ${max}</b>${bar(c.pop + c.growth, max, "#7bc47f")}</div>
      <div class="yields"><span>Industry <b>${fmt(y.ind)}</b></span><span>Science <b>${fmt(y.sci)}</b></span><span>Credits <b>${fmt(y.cr)}</b></span>${y.exo ? `<span>Exotics <b>${y.exo}</b></span>` : ""}</div>
      <p class="small">${c.capital ? "<b>Capital.</b> " : ""}Buildings: ${Object.keys(c.buildings).filter((b) => c.buildings[b]).map((b) => esc(BUILDINGS[b].name)).join(", ") || "none"}.${gunsMax(S, c) ? ` Orbital guns ${c.defense} / ${gunsMax(S, c)} hull${c.buildings.battery ? ` (battery: ${BATTERY.shots} shots of ${BATTERY.dmg} a round, repairs ${BATTERY.repair} a turn)` : ""}.` : ""}</p>
      ${(() => { const L = tradeLinks(S, sys), inc = tradeIncome(S, sys); return L.length ? `<p class="small"><b>Trade:</b> ${L.length} link${L.length === 1 ? "" : "s"} (${L.map((x) => esc(x.name)).join(", ")}): +${fmt(inc)} credits${c.buildings.market ? ", doubled by the Exchange" : ". An Exchange here doubles it"}.</p>` : besieged(S, sys) ? "" : `<p class="small muted"><b>Trade:</b> no partners within ${TRADE.range} hexes: your own colonies and treaty partners' trade with each other.</p>`; })()}
      ${siegeHTML(sys, true)}
      <h3>Building</h3>`;
    if (!c.queue.length) h += `<p class="small muted">Nothing. Industry stockpiles (up to 40). Pick something below.</p>`;
    // The item being built gets its progress bar; the ones waiting behind it are single slim lines.
    h += `<ol class="queue">${c.queue.map((q, i) => `<li class="${i === 0 || q.progress > 0 ? "" : "wait"}"><span>${i ? `<i class="qn">${i + 1}</i>` : ""}${esc(q.name)}${q.exotics ? ` <i class="exo">${q.exotics}◆</i>` : ""}</span>${i === 0 || q.progress > 0 ? bar(q.progress, q.cost) : ""}<span class="small">${Math.floor(q.progress)}/${q.cost}${i === 0 ? ` · ${y.ind ? Math.max(1, Math.ceil((q.cost - q.progress) / y.ind)) + "t" : "—"}` : ""}</span><button class="x" data-deq="${i}" title="Remove">×</button></li>`).join("")}</ol>`;
    if (c.queue.length) { const rc = rushCost(S, sys.id); h += `<button class="btn small" data-rush ${me.credits < rc ? "disabled" : ""}>Rush ${esc(c.queue[0].name)} for ${rc} credits</button>`; }
    const opts = buildOptions(S, sys);
    // Compact chips, ships then buildings: the short name and the cost (the full description is the chip's tooltip).
    const tip = (o) => (o.kind === "ship" ? `${shipLabel(me.id, o.id)}: ${SHIPS[o.id].text}` + (countersOf(o.id).length ? ` Strong against ${countersOf(o.id).join(", ")}.` : "") + (SHIPS[o.id].skill && counteredBy(o.id).length ? ` Weak against ${counteredBy(o.id).map((u) => SHIPS[u].name.toLowerCase() + "s").join(", ")}.` : "") : `${BUILDINGS[o.id].name}: ${BUILDINGS[o.id].text}`);
    const chip = (o) => `<button class="chip" data-build="${o.kind}:${o.id}" title="${esc(tip(o))}">${o.kind === "ship" ? shipSVG(o.id, me.color, 15, me.id) : ""}<span class="tx"><span class="nm">${esc(chipName(o))}</span><span class="co">${o.cost}${o.exotics ? ` + ${o.exotics}◆` : ""}</span></span></button>`;
    const ships = opts.filter((o) => o.kind === "ship"), blds = opts.filter((o) => o.kind !== "ship");
    h += `<h3>Add to the queue</h3>${ships.length ? `<p class="chips-h">Ships</p><div class="chips">${ships.map(chip).join("")}</div>` : ""}${blds.length ? `<p class="chips-h">Buildings</p><div class="chips">${blds.map(chip).join("")}</div>` : ""}`;
    if (!c.buildings.shipyard) h += `<p class="small muted">Build a Shipyard here to build ships.</p>`;
  }
  if (me.explored[sys.at]) h += fold("rally", rallyHTML(sys));
  if (mine) h += fold("muster", musterHereHTML(sys));
  const fl = fleetsAt(S, sys.at).filter((f) => f.owner === me.id || seen);
  if (fl.length) h += `<h3>In orbit</h3>` + fl.map((f) => `<button class="row" data-selfleet="${f.id}"><span class="dot" style="background:${faction(S, f.owner).color}"></span>${esc(fleetName(f))}</button>`).join("");
  return h;
}
/** The Empire tab's fleets: war fleets and the rest, each a row with where it is; a long list folds away. */
function fleetListHTML(me) {
  const all = fleetsOf(S, me.id), row = (f) => { const sid = S.sysAt[f.at];
    return `<button class="row" data-selfleet="${f.id}">${shipSVG(flagship(f), me.color, 18, me.id)} ${esc(fleetName(f))}${needsRefit(S, f) ? ` <span class="tag-refit" title="Ships in this fleet need a refit at a drydock">⚙ refit${f.refitTrip && f.path.length ? " (on the way)" : ""}</span>` : ""}${f.admiral ? ` <span class="small">· ${esc(admTitle(f.admiral))}</span>` : ""}<span class="small muted"> · ${sid ? esc(S.systems[sid].name) : "deep space"}${f.path.length ? ", moving" : ", idle"}</span></button>`; };
  const war = all.filter(armed), other = all.filter((f) => !armed(f));
  const group = (title, list, open) => !list.length ? "" : list.length > 6
    ? `<details class="fleet-group"${open ? " open" : ""}><summary><b>${title} (${list.length})</b> <span class="small muted">${list.reduce((t, f) => t + f.ships.length, 0)} ships</span></summary>${list.map(row).join("")}</details>`
    : `<p class="small"><b>${title} (${list.length})</b></p>${list.map(row).join("")}`;
  const oldShips = all.reduce((t, f) => t + f.ships.filter((x) => missingFit(S, me.id, x).length).length, 0), oldFleets = all.filter((f) => needsRefit(S, f)), dock = coloniesOf(S, me.id).some((x) => x.colony.buildings.drydock);
  const refits = `<div class="card refits"><p class="small"><b>Refits:</b> ${oldShips ? `${oldShips} ship${oldShips === 1 ? "" : "s"} in ${oldFleets.length} fleet${oldFleets.length === 1 ? "" : "s"} ${oldShips === 1 ? "is" : "are"} out of date (⚙ below).` : "every ship is up to date."}${dock ? "" : " You have no Drydock yet (Orbital shipyards): until then, Shipyards fit the early systems (sensors, drives, shields), and the rest waits."}</p>
    <div class="btn-row">${oldShips ? `<button class="btn primary" data-alldock>Send all out-of-date ships for refits</button>` : ""}<button class="btn" data-autorefit>${me.autoRefit ? "✓ " : ""}Standing order: idle fleets go for refits</button></div>
    <p class="small muted">"Send all" splits the out-of-date ships off their fleets. The standing order sends whole fleets, but only idle ones (not those holding position).</p></div>`;
  return `<h3>Fleets (${all.length})</h3>${refits}${group("War fleets", war, war.length <= 12)}${group("Scouts, transports and colony ships", other, false)}`;
}
function fleetName(f) {
  const counts = {}; for (const x of f.ships) counts[x.type] = (counts[x.type] || 0) + 1;
  return Object.entries(counts).map(([t, n]) => `${n > 1 ? n + " " : ""}${shipLabel(f.owner, t, n > 1)}`).join(", ");
}
/** A mining field: what it gives, what's left, and who's mining it. */
function fieldHTML() {
  const fd = fieldAt(S, sel.hex), me = player(S);
  if (!fd) { sel = null; return `<p class="muted">That field is mined out.</p>`; }
  const K = MINING.kinds[fd.kind], unit = K.res === "credits" ? "credits" : K.res === "fuel" ? "fuel" : "exotics";
  const at = fleetsAt(S, sel.hex).filter((f) => seesFleet(S, me, f) && f.ships.some((x) => SHIPS[x.type].mine));
  const y = miningYields(S, me.id).find((x) => x.hex === sel.hex);
  return `<h2>${esc(K.name)}</h2><p class="muted">In open space near ${esc(nearestSys(sel.hex))}. ${esc(K.text)}</p>
    <div class="kv"><span>Left</span><b>${Math.round(fd.left)} ${unit}</b>${bar(fd.left, fd.size, "#c9a66b")}</div>
    <p class="small">A mining ship parked here mines <b>${K.per} ${unit}</b> a turn (up to ${MINING.perField} ships of yours at once; half as much again with a deep-space station of yours within ${MINING.stationRange} hexes). It doesn't mine while moving, or while enemy warships are here.</p>
    ${y ? `<p class="good small"><b>Yours:</b> ${y.n} mining ship${y.n === 1 ? "" : "s"} here, +${y.amt} ${unit} a turn${y.station ? " (with your station's help)" : ""}.</p>` : ""}
    ${at.filter((f) => f.owner !== me.id).map((f) => `<p class="small muted">${esc(faction(S, f.owner).name)} has mining ships here.</p>`).join("")}
    <p class="small muted">Build mining ships at a shipyard and send them here. They're unarmed, and pirates hunt them: guard them, or keep them close to home.</p>`;
}
const nearestSys = (hex) => { const n = Object.values(S.systems).sort((a, b) => distance(a.at, hex) - distance(b.at, hex))[0]; return n ? n.name : "deep space"; };
function fleetHTML() {
  const f = S.fleets[sel.id], me = player(S);
  if (!f) { sel = null; return `<p class="muted">That fleet is gone.</p>`; }
  const mine = f.owner === me.id, F = faction(S, f.owner);
  const sid = S.sysAt[f.at], sys = sid && S.systems[sid];
  let h = `<h2><span class="dot" style="background:${F.color}"></span>${mine ? "Your fleet" : esc(F.name)}</h2><p class="muted">${sys ? `At ${esc(sys.name)}` : "In deep space"}${S.hexes[f.at].terrain === "nebula" ? ", inside a nebula" : ""}. Speed ${fleetSpeed(S, f)}.</p>`;
  // Ships by type: a row each with how many and their hull, and each ship's hull a click away.
  const byType = [...new Set(f.ships.map((x) => x.type))].map((t) => { const list = f.ships.filter((x) => x.type === t); return { t, st: shipStats(S, f.owner, t, list[0]), list }; });
  h += `<ul class="ships grouped">${byType.map(({ t, st, list }) => { const hull = list.reduce((a, x) => a + x.hull, 0), max = list.reduce((a, x) => a + shipStats(S, f.owner, t, x).hull, 0), hurt = list.filter((x) => x.hull < shipStats(S, f.owner, t, x).hull).length;
    return `<li><b>${shipSVG(t, F.color, 22, f.owner)} ${list.length > 1 ? `${list.length} × ` : ""}${esc(shipLabel(f.owner, t))}</b>${st.skill ? `<span class="small">skill ${st.skill}, ${st.dmg} dmg each</span>` : ""}${bar(hull, max, hurt ? "#e0a050" : "#7bc47f")}<span class="small">${hull}/${max} hull${hurt ? ` · ${hurt} damaged` : ""}</span>${list.length > 1 ? `<details class="small"><summary>Each ship</summary>${list.map((x) => `<div>${bar(x.hull, st.hull, x.hull < st.hull ? "#e0a050" : "#7bc47f")} ${x.hull}/${st.hull}</div>`).join("")}</details>` : ""}</li>`; }).join("")}</ul>`;
  if (f.ships.length > 1) h += `<p class="small muted">${f.ships.length} ships in all.</p>`;
  // What its warships are built to beat, and what beats them.
  const roles = [...new Set(f.ships.map((x) => x.type))].filter((t) => countersOf(t).length || (SHIPS[t].skill && counteredBy(t).length));
  if (roles.length) h += `<p class="small muted">${roles.map((t) => `<b>${esc(SHIPS[t].name)}s</b>${countersOf(t).length ? ` beat ${esc(countersOf(t).join(", "))}` : ""}${counteredBy(t).length ? `${countersOf(t).length ? "; " : " "}weak against ${esc(counteredBy(t).map((u) => SHIPS[u].name.toLowerCase() + "s").join(", "))}` : ""}.`).join(" ")}</p>`;
  if (cloaked(f, S)) h += `<p class="small ${mine ? "muted" : "bad"}"><b>Cloaked.</b> ${mine ? "Other powers see it only close up: a world within a hex or so, a scout within " + DETECT.scout + ", other ships only in its own hex. It slips past enemy fleets, and strikes first in battle." : "You've detected it: it's close to one of your worlds, or a scout of yours has it in range."}</p>`;
  else if (mine && f.ships.some((x) => SHIPS[x.type].cloak)) h += `<p class="small muted">Its stealth corvettes are cloaked, but the rest of the fleet isn't, so it's seen as usual. Detach them to sail unseen.</p>`;
  if (mine && f.ships.some((x) => SHIPS[x.type].mine)) {
    const fd = fieldAt(S, f.at), y = miningYields(S, me.id).find((x) => x.hex === f.at);
    h += fd ? (y ? `<p class="small good"><b>Mining</b> the ${esc(MINING.kinds[fd.kind].name.toLowerCase())}: +${y.amt} ${MINING.kinds[fd.kind].res} a turn, ${Math.round(fd.left)} left.${y.idle ? ` (${y.idle} ship${y.idle === 1 ? "" : "s"} idle: at most ${MINING.perField} mine a field.)` : ""}</p>` : `<p class="small bad">At the ${esc(MINING.kinds[fd.kind].name.toLowerCase())}, but not mining: ${f.path.length ? "it's moving on" : "enemy warships are here"}.</p>`)
      : `<p class="small muted">Mining ships mine at asteroid fields, gas clouds and crystal drifts in open space (on the map between the systems). Send them to one and leave them there.</p>`;
    // Not at work: the nearest fields it could work, a tap away.
    if (!miningNow(S, f) && !(f.path.length && f.dest && fieldAt(S, f.dest))) {
      const sug = minableFields(S, me.id, f.at, f).slice(0, 3);
      h += sug.length ? `<h3>Fields to mine</h3><div class="opts">${sug.map((x, i) => `<button class="opt${i ? "" : " on"}" data-minego="${x.hex}"><b>${esc(x.name)}</b><small>near ${esc(x.near)} · ${x.turns ? `${x.turns} turn${x.turns === 1 ? "" : "s"}` : "here"} · +${x.per} ${x.res} a turn · ${x.left} left${x.station ? " · your station's bonus" : ""}</small></button>`).join("")}</div>`
        : `<p class="small muted">No field you've charted has room for it (or they're all mined out, or guarded): scout the open space between the systems for more.</p>`;
    } else if (f.path.length && f.dest && fieldAt(S, f.dest)) { const fd = fieldAt(S, f.dest); h += `<p class="small">On its way to the ${esc(MINING.kinds[fd.kind].name.toLowerCase())} near ${esc(nearestSys(f.dest))}: ${turnStops(S, f).length} turn${turnStops(S, f).length === 1 ? "" : "s"}.</p>`; }
  }
  if (mine && fuelMax(S, f) !== Infinity) { const fu = fuelOf(S, f), mx = fuelMax(S, f), here = inSupplyAt(S, f.owner, f.at);
    h += `<div class="kv"><span>Fuel</span><b class="${fu ? "" : "bad"}">${fu} / ${mx}</b>${bar(fu, mx, fu > 1 ? "#7bc47f" : "#e0a050")}</div><p class="small ${fu ? "muted" : "bad"}" style="margin-top:-4px">${here ? (f.dry === S.turn ? `<b class="bad">In supply, but your fuel reserve is short:</b> it refuels and moves at full speed only when the reserve can pay.` : "In supply: it refuels from your fuel reserve.") : fu ? `Beyond supply: each turn it moves burns one. ${fu} turn${fu === 1 ? "" : "s"} of travel left.` : "Out of fuel: it crawls a hex a turn. Bring it back within reach of a colony or a fuel depot."} Colonies and outposts with a fuel depot refuel it.</p>`; }
  // Fuel tankers: what they carry, and what they're doing with it.
  const tk = f.ships.filter((x) => x.type === "tanker").length;
  if (mine && tk) { const cg = cargoOf(f), max = tk * SHIPS.tanker.cargo, point = tankerPoints(S, me.id).includes(f), cut = !f.path.length && cg > 0 && !point;
    const fed = point ? fleetsOf(S, me.id).filter((o) => o !== f && distance(o.at, f.at) <= FUEL.tankerRange).length : 0;
    h += `<div class="kv"><span>Fuel aboard</span><b>${cg} / ${max}</b>${bar(cg, max, "#6fb3d9")}</div><p class="small ${cut ? "bad" : "muted"}" style="margin-top:-4px">${f.path.length ? "On the move: it tops up this fleet's tank when it runs dry." : cut ? "<b>Cut:</b> enemy warships here, so it gives no supply. Clear them, or move it." : cg ? `<b>Supply point:</b> parked, it keeps your fleets within ${FUEL.tankerRange} hexes in supply${fed ? ` (${fed} fleet${fed === 1 ? "" : "s"} near it now)` : ""}, a unit of fuel each a turn.` : "Empty: bring it back within reach of a colony or a fuel depot to fill up."} Unarmed: keep it escorted.</p>`; }
  if (f.admiral) h += admiralCard(f.admiral, mine);
  if (!mine) return h + (atWar(S, me.id, f.owner) ? `<p class="bad">At war with you.</p>` : "");
  // Home ground, or deep in enemy space.
  { const tr = territoryAt(S, f.at);
    if (tr === me.id) h += `<p class="small good">In your territory: +${HOME.speed} move when it starts a turn here, and it mends ${HOME.mend} hull a turn.</p>`;
    else if (tr && atWar(S, me.id, tr)) h += `<p class="small ${inSupply(S, f) ? "muted" : "bad"}">In ${esc(faction(S, tr).name)}'s territory${inSupply(S, f) ? ", but in your supply: it fights as well as at home." : `, out of your supply: −${HOME.deep} to hit in battle here. A tanker or depot nearby puts it back in supply.`}</p>`; }
  // The admiral's power.
  if (f.admiral) { const P = ADMIRAL_POWERS[powerOf(f.admiral)], w = powerWait(S, f), on = powerOn(S, f, powerOf(f.admiral));
    h += `<div class="card-sub"><p class="small"><b>${esc(P.name)}</b> (${esc(f.admiral.name)}'s power): ${esc(P.text)} <span class="muted">Ready again ${P.every} turns after use.</span></p>
      <div class="btn-row"><button class="btn small ${w ? "" : "primary"}" data-power ${w || on ? "disabled" : ""}>${on ? "In use this turn" : w ? `Ready in ${w} turn${w === 1 ? "" : "s"}` : `Use: ${esc(P.name)}`}</button></div></div>`; }
  const reserve = me.reserve || [];
  if (armed(f)) h += f.admiral ? `<div class="btn-row"><button class="btn small" data-relieve>Send ${esc(f.admiral.name)} to the reserve</button></div>`
    : reserve.length ? `<h3>Give it an admiral</h3>${reserve.map((a) => `<button class="row" data-assign="${a.id}">${esc(admTitle(a))}<span class="small muted"> · ${a.wins} win${a.wins === 1 ? "" : "s"}${a.traits.length ? " · " + a.traits.map((t) => ADMIRAL_TRAITS[t].name).join(", ") : ""}</span></button>`).join("")}`
    : `<p class="small muted">No admiral. A fleet of two warships or more that wins a battle may find one among its captains.</p>`;
  if (armed(f)) {
    const ok = inSupply(S, f), st = STANCES[f.stance] || STANCES.balanced;
    h += `<p class="small ${ok ? "" : "bad"}"><b>Supply:</b> ${ok ? `in supply (within ${supplyRange(S, f.owner)} hexes of a world or outpost of yours)` : `out of supply${f.out ? ` for ${f.out} turn${f.out === 1 ? "" : "s"}` : ""}: from the second turn its warships wear down a hull point a turn. Bring it within ${supplyRange(S, f.owner)} hexes of a world or outpost of yours.`}</p>`;
    h += `<h3>Battle stance</h3><div class="opts">${Object.entries(STANCES).map(([k, x]) => `<button class="opt ${(f.stance || "balanced") === k ? "on" : ""}" data-stance="${k}" aria-pressed="${(f.stance || "balanced") === k}"><b>${esc(x.name)}</b><small>${esc(x.text)}</small></button>`).join("")}</div>`;
  }
  if (f.path.length) { const turns = turnStops(S, f).length, dry = mine && fuelMax(S, f) !== Infinity && !inSupplyAt(S, f.owner, f.dest) && turns > fuelOf(S, f);
    h += `<p>Heading for ${esc(S.sysAt[f.dest] ? S.systems[S.sysAt[f.dest]].name : "a point in space")}: ${turns} turn(s).</p>${mine && usesReserve(me.id) ? `<div class="btn-row"><button class="btn small ${f.burn ? "primary" : ""}" data-burn aria-pressed="${!!f.burn}" title="Burn hard: +${FUEL.burnSpeed} hex a turn until it arrives. In supply each turn costs ${burnCost(S, f)} fuel from your reserve; beyond it, an extra turn of the fleet's own fuel.">${f.burn ? "Burning hard ✓" : "Burn hard"}</button><span class="small muted">${f.burn ? `+${FUEL.burnSpeed} hex a turn; ${burnCost(S, f)} reserve fuel a turn in supply, an extra turn of its own beyond.` : `+${FUEL.burnSpeed} hex a turn for ${burnCost(S, f)} fuel a turn.`}</span></div>` : ""}${dry ? `<p class="small bad">It ends beyond supply, and it has fuel for ${fuelOf(S, f)} turn${fuelOf(S, f) === 1 ? "" : "s"} of travel: it may run dry on the way, and crawl.</p>` : ""}`; }
  const eng = mine && engaged(S, f);
  // Damaged ships: off to the yards, and (if asked) back again once mended.
  const hurt = mine ? damagedShips(S, f) : [];
  if (f.repairAt && mine) { const rp = S.systems[f.repairAt]; h += `<p class="small"><b>For repairs</b> at ${esc(rp ? rp.name : "the yards")}${f.rejoin && S.fleets[f.rejoin] ? "; it rejoins its fleet once mended" : ""}.</p>`; }
  else if (hurt.length && hurt.every((x) => shipStats(S, f.owner, x.type, x).speed)) {
    const sp = Math.min(...hurt.map((x) => shipStats(S, f.owner, x.type, x).speed)), rp = repairPlace(S, f.owner, f.at, hurt, sp);
    if (rp) h += `<h3>Damaged ships (${hurt.length})</h3><p class="small muted" style="margin-top:-4px">Best place to mend them: <b>${esc(rp.sys.name)}</b> (${rp.how === "drydock" ? "a drydock: fully repaired at once" : rp.how === "station" ? `a station: ${YARDS.station} hull a turn` : "a world of yours: 1 hull a turn"}), about ${rp.turns} turn${rp.turns === 1 ? "" : "s"} there and mended.${eng ? " They withdraw from the battle first." : ""}${hurt.length < f.ships.length ? " The rest of the fleet stays." : ""}</p>
      <div class="btn-row"><button class="btn small" data-repair="0">Send for repairs</button>${hurt.length < f.ships.length ? `<button class="btn small" data-repair="1">Repair, then rejoin this fleet</button>` : ""}</div>`;
    else h += `<p class="small muted"><b>${hurt.length} damaged ship${hurt.length === 1 ? "" : "s"}.</b> No world of yours can repair them right now: every one in reach is under siege.</p>`;
  }
  if (mine && f.withdraw) h += `<p class="small bad"><b>Withdrawing.</b> At the end of the turn it fights the first exchange (defensively), then breaks off and pulls back toward your nearest world.</p><div class="btn-row"><button class="btn small" data-withdraw="off">Stay and fight</button></div>`;
  else if (eng) h += `<p class="small bad"><b>Engaged.</b> Enemy warships${S.sysAt[f.at] && S.systems[S.sysAt[f.at]].colony && atWar(S, me.id, S.systems[S.sysAt[f.at]].colony.owner) ? " or guns" : ""} share this hex: the battle goes on each turn, and the fleet can't simply sail away.</p><div class="btn-row"><button class="btn" data-withdraw title="It fights the first exchange of the next battle defensively, then breaks off and pulls back toward your nearest world. The enemy gets no more shots at it.">Withdraw</button></div>`;
  // Scouts: a standing order to explore on their own.
  if (canExplore(f)) {
    const goal = { chart: "uncharted space", anomaly: "an anomaly to survey", refuel: "home to refuel" }[f.exploreGoal] || "the unknown";
    h += f.explore ? `<p class="small good"><b>Exploring on its own:</b> heading for ${goal}${f.path.length ? ` (${turnStops(S, f).length} turn${turnStops(S, f).length === 1 ? "" : "s"})` : ""}. It picks a new goal each time it gets there.</p><div class="btn-row"><button class="btn small" data-explore="off">Stop exploring</button></div>`
      : `<div class="btn-row"><button class="btn small primary" data-explore="on">Explore on its own</button></div><p class="small muted" style="margin-top:-2px">It charts the nearest unknown space, surveys anomalies it knows of, steers clear of enemy warships, and comes home to refuel. Any order you give it ends this.</p>`;
  }
  h += `<div class="btn-row"><button class="btn primary" data-move>${moveMode ? "Click a hex…" : "Move"}</button>${f.path.length ? `<button class="btn" data-stop>Stop</button>` : `<button class="btn" data-sentry>${f.sentry ? "Wake" : "Hold here"}</button>`}</div>`;
  if (!sys && mine && f.ships.some((x) => x.type === "outpost") && S.hexes[f.at].terrain !== "rift") {
    const c = canFoundStation(S, f.id);
    h += has(S, me.id, "orbitalYards") ? `<button class="btn wide" data-deepstation ${c.error ? "disabled" : ""} title="${esc(BUILDINGS.station.text)}">Build a deep-space station here (the outpost ship and ${Math.round(BUILDINGS.station.cost * OUTPOST_BUY.rate)} credits)</button>${c.error && !/credits/.test(c.error) ? `<p class="small muted">${esc(c.error)}</p>` : ""}`
      : `<p class="small muted">With Orbital shipyards, an outpost ship can build a station here in deep space.</p>`;
  }
  const held = sys && !sys.colony && fleetsAt(S, sys.at).find((o) => armed(o) && atWar(S, me.id, o.owner));
  if (held) { const wild = held.owner === "beasts" || held.owner === "pirates", nm = SHIPS[held.ships[0].type].name.toLowerCase(), n = held.ships.length;
    h += `<p class="small bad">${wild ? (n > 1 ? `${n} ${nm}s hold` : `A ${nm} holds`) : `${esc(faction(S, held.owner).name)}'s warships hold`} this system: destroy ${wild && n === 1 ? "it" : "them"} before you can settle here.</p>`; }
  else if (sys && !sys.colony) {
    const col = f.ships.some((x) => x.type === "colony") && canSettle(S, me.id, sys, "colony"), out = f.ships.some((x) => x.type === "outpost" || x.type === "colony");
    if (col) h += `<button class="btn primary wide" data-settle>Found a colony on ${esc(sys.name)}</button>`;
    else if (out) h += `<button class="btn wide" data-settle>Claim ${esc(sys.name)} as an outpost</button><button class="btn wide" data-settle="depot" ${me.credits < FUEL.foundWithDepot ? "disabled" : ""}>Claim it with a fuel depot (${FUEL.foundWithDepot} credits): supply from the start</button>`;
  }
  const o = invasionOdds(S, f.id);
  if (o && o.troops) {
    const war = atWar(S, me.id, sys.colony.owner);
    const tr = f.ships.filter((x) => x.type === "transport").length, per = shipStats(S, me.id, "transport").troops;
    const gf = garrisonFactor(sys), defParts = (sys.colony.kind === "outpost" ? "an outpost: 0.5" : `population ${sys.colony.pop} × ${RULES.troopDefensePerPop}${sys.colony.capital ? " + 2 for a capital" : ""}${sys.colony.buildings.battery ? ` + ${BATTERY.garrison} for its battery's troops` : ""}`) + (gf < 1 ? `, × ${Math.round(gf * 100)}% after ${sys.colony.siege} turns of siege` : "");
    h += `<p class="small">Invasion: your troops ${o.troops} against their defense ${o.defense}.${o.guarded ? " Their orbital guns or warships still hold the orbit. Keep warships here: the battle at the end of the turn knocks the guns out, and a world under siege can't repair them, so you can land next turn." : ""}${!war ? " You're not at war with them." : ""}</p>
      <p class="small muted" style="margin-top:-4px">Troops: ${tr} transport${tr === 1 ? "" : "s"} × ${per} = ${o.troops}. Defense: ${defParts} = ${o.defense}. ${o.troops >= o.defense ? "<b class=\"good\">Enough: the landing takes it.</b>" : `<b class="bad">Not enough: ${fmt(o.defense - o.troops)} more troops needed, or the transports are lost.</b>`}</p><button class="btn wide ${o.troops >= o.defense ? "primary" : ""}" data-invade ${!war || o.guarded ? "disabled" : ""}>Land the troops</button>`;
  }
  // Systems: research reaches a ship only at a drydock.
  if (mine) { const old = f.ships.filter((x) => missingFit(S, me.id, x).length);
    if (old.length) { const miss = [...new Set(old.flatMap((x) => missingFit(S, me.id, x)))], dock = refitPlace(S, me.id, f.at, old), yardOnly = !old.some((x) => needsDrydock(S, me.id, x));
      const atDock = dock && dock.at === f.at;
      h += `<p class="small bad"><b>Refit needed:</b> ${old.length} of these ships ${old.length === 1 ? "lacks" : "lack"} ${esc(miss.join(", "))}. ${atDock ? `They're at ${esc(dock.name)}: refitted at the end of this turn.` : dock ? `The nearest ${yardOnly ? "shipyard or drydock" : "drydock"} that can do it is at ${esc(dock.name)}, ${distance(dock.at, f.at)} hexes away.` : yardOnly ? "No shipyard or drydock of yours can refit now." : "That needs a Drydock (Orbital shipyards); a Shipyard fits only the early systems (sensors, drives, shields)."}</p>`
        + (dock && !atDock ? `<div class="btn-row"><button class="btn primary" data-todock="all">Send the fleet to ${esc(dock.name)} for a refit</button>${old.length < f.ships.length ? `<button class="btn" data-todock="old">Send only the ${old.length} out of date</button>` : ""}</div>` : ""); } }
  // Raiding an enemy's fuel depot.
  if (canRaidDepot(S, f.id)) h += `<h3>Their fuel depot</h3><p class="small muted" style="margin-top:-4px">Take its fuel: this fleet and its tankers fill up, and the depot gives them no supply for ${DEPOT_RAID.cut} turns.</p><button class="btn wide" data-depotraid>Raid the depot</button>`;
  // The Corridor Engine's gate (an open game): from the Engine world to any of your worlds.
  const gt = gateTargets(S, f.id);
  if (gt.length) { const E = engineHeld(S), shut = S.turn < E.gate;
    h += `<h3>The Engine's gate</h3><p class="small muted" style="margin-top:-4px">${shut ? `It opens again on turn ${E.gate}.` : `Jump this fleet to any of your worlds, now. Then the gate rests ${ENGINE.gateEvery} turns.`}</p>`
      + (shut ? "" : `<div class="opts">${gt.map((x) => `<button class="opt" data-gate="${x.id}"><b>${esc(x.name)}</b> <small>${distance(x.at, f.at)} hexes</small></button>`).join("")}</div>`); }
  // A targeted barrage: an enemy world's orbit held, one building destroyed (the Shipyard takes its queued ships with it).
  const bt = barrageTargets(S, f.id);
  if (bt.length) h += `<h3>Targeted barrage</h3><p class="small muted" style="margin-top:-4px">You hold the orbit: destroy one building, once a turn. The Shipyard takes the ships in its yards with it. No population is lost.</p>`
    + (f.barraged === S.turn ? `<p class="small">This fleet has fired its barrage this turn.</p>` : `<div class="opts">${bt.map((b) => `<button class="opt" data-barrage="${b}"><b>${esc(BUILDINGS[b].name)}</b></button>`).join("")}</div>`);
  const others = fleetsAt(S, f.at).filter((o) => o.owner === me.id && o.id !== f.id);
  if (others.length) h += `<h3>Join with</h3>` + (others.length > 1 ? `<button class="btn wide" data-mergeall>Join all ${others.length} fleets here into this one (${others.reduce((t, o) => t + o.ships.length, 0)} ships)</button>` : "")
    + others.map((o) => `<button class="row" data-merge="${o.id}">${esc(fleetName(o))}</button>`).join("");
  const types = [...new Set(f.ships.map((x) => x.type))];
  // Split off by type: one, half or all of them (the most damaged first), into a fleet of their own here.
  if (f.ships.length > 1) h += `<h3>Split off by type</h3><p class="small muted" style="margin-top:-4px">Into a new fleet here. The most damaged go first; the admiral stays.</p>`
    + types.map((t) => { const n = f.ships.filter((x) => x.type === t).length, all = n === f.ships.length;
      return `<div class="split-row"><span>${shipSVG(t, me.color, 18, me.id)} ${esc(shipLabel(me.id, t))}${n > 1 ? ` ×${n}` : ""}</span><span class="opts">${[["1", "1"], ...(n >= 4 ? [["half", `Half (${Math.floor(n / 2)})`]] : []), ...(n > 1 ? [["all", all ? `All but 1 (${n - 1})` : `All ${n}`]] : [])].map(([k, label]) => `<button class="opt" data-split="${t}:${k}"><b>${label}</b></button>`).join("")}</span></div>`; }).join("");
  // Detach a chosen number of ships and send them on: to a world, or at an enemy.
  if (f.ships.length > 1) h += `<h3>Detach and send</h3><p class="small muted" style="margin-top:-4px">Choose how many of each to take (the soundest go), then click where to send them: a world, or an enemy fleet's hex. The admiral stays.</p>`
    + types.map((t) => { const n = f.ships.filter((x) => x.type === t).length;
      return `<div class="split-row"><label for="dt-${t}">${shipSVG(t, me.color, 18, me.id)} ${esc(shipLabel(me.id, t))} <span class="muted">of ${n}</span></label><input type="number" class="num" id="dt-${t}" data-detach-n="${t}" min="0" max="${n}" value="0" style="width:4.5em"></div>`; }).join("")
    + `<div class="btn-row"><button class="btn" data-detach="send">Detach and send…</button>${eng ? `<button class="btn" data-detach="withdraw">Detach and withdraw them</button>` : ""}</div>`;
  return h;
}
// ---------- Objectives: the race to win, at a glance ----------
/** Every technology the Corridor Engine needs, in an order you could research them. */
function engineChain() {
  const out = [], seen = new Set();
  const visit = (id) => { if (seen.has(id)) return; seen.add(id); const t = TECHS.find((x) => x.id === id); t.needs.forEach(visit); out.push(t); };
  visit("engine");
  return out;
}
const ibar = (v, max, color) => `<span class="meter" style="display:inline-block;width:100px;vertical-align:middle;margin:0 6px 0 0"><span style="width:${Math.max(0, Math.min(100, (v / max) * 100))}%;background:${color}"></span></span>`;
const stepLi = (state, text) => `<li class="${state}"><span>${state === "done" ? "✓" : state === "now" ? "▶" : "○"}</span>${text}</li>`;
/** The victories you've already won and played on from: "by the Corridor Engine, turn 132". */
const VICTORY_WAYS = { conquest: "by conquest", engine: "by the Corridor Engine", score: "on score" };
const pastVictories = () => (S.kept || []).filter((k) => VICTORY_WAYS[k.reason]).map((k) => `won ${VICTORY_WAYS[k.reason]} on turn ${k.turn}`);
function objectivesHTML() {
  const me = player(S), alive = S.factions.filter((f) => f.alive), rivals = alive.filter((f) => f.id !== me.id), all = S.factions.filter((f) => f.id !== me.id);
  const turnsLeft = RULES.maxTurns - S.turn;
  const ranked = alive.map((f) => ({ f, sc: score(S, f.id) })).sort((a, b) => b.sc - a.sc), myRank = ranked.findIndex((x) => x.f.id === me.id) + 1, mine = score(S, me.id), lead = ranked[0];
  let h = `<h2>Objectives</h2>`;
  h += `<div class="kv small" style="margin-bottom:10px"><span>Game</span><span>${S.mode === "open" ? `${turnText()}: no end but the one you choose (Menu → Retire)` : `${ibar(S.turn, RULES.maxTurns, "var(--gold)")} Turn ${S.turn} of ${RULES.maxTurns} (${turnsLeft} left)`}</span>
    <span>Standing</span><span>Score <b>${mine}</b>, ${myRank === 1 ? `<b class="good">first</b> of ${alive.length}` : `<b>${ordinal(myRank)}</b> of ${alive.length}`}</span>${pastVictories().length ? `
    <span>Victories</span><span class="gold">🏆 ${esc(pastVictories().map((v) => v[0].toUpperCase() + v.slice(1)).join("; "))}. You played on.</span>` : ""}</div>`;
  h += `<p class="small muted">Win one of three ways. Lose if your last world falls, or if a rival wins first.</p>`;
  const live = S.crisis && (S.crisis.stage === "stirring" || S.crisis.stage === "awake");
  if (live) h += crisisHTML();
  // 1. Conquest.
  const met = all.filter((f) => me.met[f.id]).length, fallen = all.filter((f) => !f.alive).length, atWarWith = rivals.filter((f) => atWar(S, me.id, f.id)).length;
  const cBadge = rivals.length === 0 ? ["Won", "good"] : fallen ? ["Under way", "good"] : atWarWith ? ["At war", ""] : ["Not started", ""];
  h += `<div class="card obj"><h3 class="obj-h">Conquest <span class="badge-status ${cBadge[1]}">${cBadge[0]}</span></h3>
    <div class="kv small"><span>Rivals left</span><span>${ibar(fallen, all.length, "var(--bad)")} ${rivals.length} of ${all.length} still standing (${fallen} fallen)</span>
    <span>Known</span><span>${met} of ${all.length} met · at war with ${atWarWith}</span></div>
    <p class="small" style="margin-top:6px"><b class="good">Win:</b> be the last power standing: take every rival's last world (troop transports invade worlds you've cleared of defenders).</p></div>`;
  // 2. The Corridor Engine.
  const done = me.research.done, chain = engineChain(), cap = S.systems[me.capital];
  const q = cap && cap.colony ? cap.colony.queue.find((x) => x.id === "engine") : null, built = cap && cap.colony && cap.colony.buildings.engine;
  const techDone = chain.filter((t) => done.includes(t.id)).length;
  const EH = engineHeld(S);
  const EC = engineCharge(S);
  const eBadge = EH ? (EH.owner === me.id ? ["You hold it", "good"] : ["A rival holds it", "bad"]) : EC ? (EC.owner === me.id ? [EC.paused ? "Paused" : `Charging: ${EC.left}`, EC.paused ? "" : "good"] : ["A rival's is charging", "bad"]) : S.winner === me.id && S.winReason === "engine" ? ["Won", "good"] : q ? ["Building", "good"] : done.includes("engine") ? ["Ready to build", "good"] : techDone ? ["Researching", ""] : ["Not started", ""];
  let firstOpen = true;
  const step = (isDone, text) => { const st = isDone ? "done" : firstOpen ? (firstOpen = false, "now") : ""; return stepLi(st, text); };
  h += `<div class="card obj"><h3 class="obj-h">The Corridor Engine <span class="badge-status ${eBadge[1]}">${eBadge[0]}</span></h3>
    <div class="kv small"><span>Research</span><span>${ibar(techDone, chain.length, "#a8e0ff")} ${techDone} of ${chain.length} technologies</span>
    <span>Exotics</span><span>${fmt(me.exotics)} of ${BUILDINGS.engine.exotics} it needs</span></div>
    <ol class="steps-list">${chain.map((t) => step(done.includes(t.id), `Research ${esc(t.name)}${me.research.current === t.id ? ` (now: ${Math.round((me.research.progress / t.cost) * 100)}%)` : ""}`)).join("")}
    ${step(!!q || !!built, `Queue the Corridor Engine at your capital${cap ? `, ${esc(cap.name)}` : ""} (${BUILDINGS.engine.cost} industry, ${BUILDINGS.engine.exotics} exotics)`)}
    ${step(!!built, `Finish it${q ? `: ${Math.round((q.progress / q.cost) * 100)}% built` : ""}`)}
    ${S.mode === "open" ? "" : step(false, `Charge it for ${ENGINE.charge} turns, with the Wardens beaten and its orbit clear${EC && EC.owner === me.id ? `: <b>${EC.left} to go</b>${EC.paused ? ` (paused: ${EC.paused === "wardens" ? "the Wardens stand" : "enemy warships hold its orbit"})` : ""}` : ""}`)}</ol>
    ${S.mode === "open" ? engineOpenHTML(me) : `<p class="small" style="margin-top:6px"><b class="good">Win:</b> finish the Corridor Engine at your capital, then keep it for ${ENGINE.charge} turns of charging. It only charges once the Wardens are beaten (finishing it wakes them), and not while enemy warships hold its orbit. <b class="bad">Watch:</b> every power not allied with you goes to war to stop it, and whoever takes its world takes the Engine.</p>`}</div>`;
  // 3. Score.
  const gap = lead.f.id === me.id ? (ranked[1] ? mine - ranked[1].sc : mine) : lead.sc - mine;
  const sBadge = lead.f.id === me.id ? ["Leading", "good"] : ["Behind", "bad"];
  h += `<div class="card obj"><h3 class="obj-h">Highest score at turn ${RULES.maxTurns} <span class="badge-status ${sBadge[1]}">${sBadge[0]}</span></h3>
    <div class="kv small"><span>Yours</span><span>${ibar(mine, Math.max(1, lead.sc), "var(--accent)")} ${mine}</span>
    <span>${lead.f.id === me.id ? "Next best" : "Leader"}</span><span>${lead.f.id === me.id ? (ranked[1] ? `${me.met[ranked[1].f.id] ? esc(ranked[1].f.name) : "An unmet rival"}: ${ranked[1].sc} (you lead by ${gap})` : "No one") : `${me.met[lead.f.id] ? esc(lead.f.name) : "An unmet rival"}: ${lead.sc} (${gap} ahead of you)`}</span></div>
    <p class="small" style="margin-top:6px"><b class="good">Win:</b> lead on score when turn ${RULES.maxTurns} ends. Score: 5 per colony and 2 per population, 2 per outpost, 6 per technology, 8 per key site held, 2 per battle won, and a quarter of your fleet's strength${S.crisisOff ? "" : "; when the Wardens wake, points for every machine of theirs destroyed and 30 for breaking their Heart"}.</p></div>`;
  if (!live) h += crisisHTML();
  h += sectorsHTML();
  // The rivals' race.
  const threats = [];
  for (const f of rivals) {
    const theirCap = S.systems[f.capital], tq = theirCap && theirCap.colony ? theirCap.colony.queue.find((x) => x.id === "engine") : null;
    if (tq) threats.push(`<li class="bad"><b>${esc(f.name)}</b> is building the Corridor Engine at ${esc(theirCap.name)}${me.met[f.id] ? `: ${Math.round((tq.progress / tq.cost) * 100)}% done` : ""}. Take or blockade it before it's finished.</li>`);
  }
  if (EC && EC.owner !== me.id) threats.push(`<li class="bad"><b>${esc(faction(S, EC.owner).name)}</b>'s Corridor Engine at ${esc(S.systems[EC.sys].name)} is charging: <b>${EC.left} turn${EC.left === 1 ? "" : "s"} left</b>${EC.paused ? ` (paused: ${EC.paused === "wardens" ? "the Wardens stand" : "warships hold its orbit"})` : ""}. Take the world, hold its orbit, or barrage the Engine to stop it.</li>`);
  { const E = engineHeld(S); if (E && E.owner !== me.id && me.met[E.owner]) threats.push(`<li class="bad"><b>${esc(faction(S, E.owner).name)}</b> holds the Corridor Engine at ${esc(S.systems[E.sys].name)}: ${ENGINE.scorePerTurn} score a turn, and its fleets move freely. Take it or destroy it.</li>`); }
  if (rivals.length === 1) threats.push(`<li class="war">Only ${esc(rivals[0].name)} is left: one of you will win by conquest.</li>`);
  h += `<h3>Threats</h3>` + (threats.length ? `<ul class="log">${threats.join("")}</ul>` : `<p class="small muted">No rival is close to winning yet.</p>`);
  h += S.mode === "open" ? `<p class="small muted"><b>Open rule:</b> no end but the one you choose. Your last world falling still ends it.</p>`
    : `<p class="small muted"><b>Defeat:</b> your last world falls; a rival's Corridor Engine finishes charging, or a rival stands alone; or a rival leads on score at turn ${RULES.maxTurns}.</p>`;
  return h;
}
/** An open game's Engine: who holds it and what it gives, or that the race is open. */
function engineOpenHTML(me) {
  const E = engineHeld(S), lost = (S.enginesLost || []).slice(-1)[0];
  if (!E) return `<p class="small" style="margin-top:6px"><b class="good">The prize:</b> no Corridor Engine stands${lost ? ` (the last, at ${esc(lost.at)}, was destroyed on turn ${lost.turn})` : ""}. The first to finish one holds the corridors: free corridor travel, a gate from the Engine world to any of their worlds every ${ENGINE.gateEvery} turns, +${ENGINE.tradePerColony} credits on every colony and ${ENGINE.scorePerTurn} score a turn. Work you've already done on one is kept.</p>`;
  const sys = S.systems[E.sys], mine = E.owner === me.id, on = engineActive(S, E.owner), H = faction(S, E.owner);
  return `<p class="small ${mine ? "good" : "bad"}" style="margin-top:6px"><b>${mine ? "You hold the Corridor Engine" : `${esc(H.name)} holds the Corridor Engine`}</b> at ${esc(sys.name)}, since turn ${E.built}${on ? "" : `, <b class="bad">but enemy warships hold its orbit: it gives nothing until they're driven off</b>`}.
    ${mine ? `Free corridor travel, +${ENGINE.tradePerColony} credits on every colony, ${ENGINE.scorePerTurn} score a turn, and the gate (a fleet at ${esc(sys.name)} jumps to any of your worlds; ${S.turn >= E.gate ? "open now" : `opens on turn ${E.gate}`}). <b class="bad">Watch:</b> the other powers resent whoever holds it. Lose ${esc(sys.name)} and you lose the Engine; a barrage from its orbit destroys it.`
      : `Take ${esc(sys.name)} and it's yours; or hold its orbit with its guns down and destroy it with a barrage, and the race to build one starts again.`}</p>`;
}
/** New sectors, on the Objectives tab: the one coming (announced ahead), and those opened so far. */
function sectorsHTML() {
  const c = sectorsState(S); if (!c || (!c.coming && !c.opened.length && c.next === null)) return "";
  const near = (kind) => { const xs = Object.values(S.systems).filter((x) => x.sector === kind); const ex = xs.filter((x) => player(S).explored[x.at]).length, mine = xs.filter((x) => x.colony && x.colony.owner === player(S).id).length; return `${xs.length} systems, ${ex} charted by you${mine ? `, <b class="good">${mine} yours</b>` : ""}`; };
  const left = c.coming ? c.coming.at - S.turn : 0;
  return `<div class="card obj"><h3 class="obj-h">New sectors ${c.coming ? `<span class="badge-status">Opening in ${left} turn${left === 1 ? "" : "s"}</span>` : ""}</h3>
    ${c.coming ? `<p class="small"><b>${esc(c.coming.name[0].toUpperCase() + c.coming.name.slice(1))}</b> opens beyond the rim on turn ${c.coming.at}. ${esc(c.coming.text)}</p>` : ""}
    ${c.opened.map((o) => `<p class="small"><b>${esc(o.name[0].toUpperCase() + o.name.slice(1))}</b>, opened on turn ${o.turn}: ${near(o.kind)}. ${o.sealed ? `<b class="${canCrossSealed(S, player(S).id) ? "good" : "bad"}">Sealed${canCrossSealed(S, player(S).id) ? ": your Rift drives get you in" : `: research Rift drives, or light a Rift beacon (${SECTORS.beacon.credits} credits, ${SECTORS.beacon.exotics} exotics) on a world within ${SECTORS.beacon.range} hexes`}.</b> ` : o.unsealed ? `<span class="good">Opened by a Rift beacon on turn ${o.unsealed.turn}.</span> ` : ""}<span class="muted">${esc(o.text)}</span></p>`).join("")}
    ${!c.coming && c.next !== null ? `<p class="small muted">The map grows as the game goes on: the ${c.opened.length ? "next" : "first"} new sector opens around turn ${c.next}, and every power hears what kind ${SECTORS.warn} turns ahead.</p>` : ""}</div>`;
}
/** Call a coalition against the Wardens: the target, who would come (free, for credits, or not), and the call. */
/** The assault on the Heart: each power's share of the damage so far, and so of the prize when it breaks. */
function assaultHTML() {
  const A = S.crisis && S.crisis.assault, P = CRISIS.assault, total = A ? Object.values(A).reduce((t, n) => t + n, 0) : 0;
  const rows = total ? Object.entries(A).sort((a, b) => b[1] - a[1]) : [];
  return `<div class="card-sub"><p class="small"><b>The assault on the Heart.</b> When it breaks, ${P.credits} credits, ${P.research} research and ${P.exotics} exotics are shared by every power that damaged it or the Nodes shielding it, by its share of the damage (under ${Math.round(P.min * 100)}% gets nothing). The last blow adds ${P.lastBlow} exotics.</p>
    ${rows.length ? `<ul class="mem small">${rows.map(([fid, n]) => `<li><b style="color:${faction(S, fid).color}">${esc(faction(S, fid).name)}</b>: ${Math.round((n / total) * 100)}%</li>`).join("")}</ul>` : `<p class="small muted">No one has struck it yet.</p>`}</div>`;
}
function coalitionHTML() {
  const me = player(S), K = S.crisis, A = K && K.coalition, CO = CRISIS.coalition;
  if (A && !A.done && A.until > S.turn) {
    const ships = Object.values(S.fleets).filter((f) => f.coalition === A.from && f.owner !== me.id).reduce((t, f) => t + f.ships.length, 0);
    return `<div class="card-sub"><p class="small good"><b>Coalition under way</b> against ${esc(A.name)}${A.by === me.id ? "" : `, called by ${esc(faction(S, A.by).name)}`}: ${A.members.map((x) => esc(faction(S, x).name)).join(", ")}, with ${ships} ship${ships === 1 ? "" : "s"} of theirs, until turn ${A.until}. <button class="linkish" data-center="${A.at}">Show it</button></p></div>`;
  }
  const tg = coalitionTargets(S, me.id); if (!tg.length) return "";
  const pick = tg.find((t) => t.at === coalitionPick) || tg[0], ans = coalitionAnswers(S, me.id);
  const free = ans.filter((a) => a.answer === "free"), paid = ans.filter((a) => a.answer === "paid"), cost = paid.reduce((t, a) => t + a.price, 0);
  const wait = K.lastCall && K.lastCall[me.id] && S.turn - K.lastCall[me.id] < CO.every;
  return `<div class="card-sub"><h4 style="margin:10px 0 4px">Call a coalition</h4>
    <p class="small muted" style="margin-top:0">Ask the other powers to send their fleets against one machine, and hold it with you for ${CO.turns} turns or until it falls. Nothing can harm the Heart while Nodes within ${CRISIS.shieldRange} hexes of it stand, so call them on those first.</p>
    <label class="small">Target <select id="co-target">${tg.map((t) => `<option value="${t.at}" ${t.at === pick.at ? "selected" : ""}>${esc(t.name[0].toUpperCase() + t.name.slice(1))}</option>`).join("")}</select></label>
    <ul class="small mem">${ans.map((a) => `<li class="${a.answer === "no" ? "bad" : "good"}">${esc(a.name)}: ${a.answer === "free" ? "will come" : a.answer === "paid" ? `will come for ${a.price} credits` : `won't come (${esc(a.why)})`}</li>`).join("") || `<li class="muted">You haven't met anyone.</li>`}</ul>
    <div class="btn-row"><button class="btn small" data-coalition="free" ${!free.length || wait ? "disabled" : ""}>Call those who'll come free (${free.length})</button>${paid.length ? `<button class="btn small" data-coalition="pay" ${me.credits < cost || wait ? "disabled" : ""}>Call everyone, paying ${cost} credits (${free.length + paid.length})</button>` : ""}</div>
    ${wait ? `<p class="small muted">You can call another on turn ${K.lastCall[me.id] + CO.every}.</p>` : ""}</div>`;
}
let coalitionPick = null;
document.addEventListener("change", (e) => { if (e.target && e.target.id === "co-target") coalitionPick = e.target.value; });
/** The late-game crisis, on the Objectives tab: the warning, then the Heart, its waves and who is fighting them. */
function crisisHTML() {
  const c = crisisState(S); if (!c) return "";
  const me = player(S);
  const nodeList = (c.nodes || []).map((n) => `<button class="linkish" data-center="${n.at}">${esc(n.place)}</button>`).join(", ");
  if (c.stage === "signs") return `<div class="card obj crisis"><h3 class="obj-h">The Wardens <span class="badge-status bad">The Signs</span></h3>
    <p class="small">Something under the rifts is waking. ${c.watchers ? `${c.watchers} Warden Watcher${c.watchers === 1 ? " has" : "s have"} surfaced by the rifts: dormant, armed, and watching. ${(() => { const fw = (c.watcherList || []).filter((w) => (me.foundW || {})[w.id]), left = c.watchers - fw.length;
      return `${fw.length ? `Found: ${fw.map((w) => `<button class="linkish" data-center="${w.at}">${esc(w.place)}</button>`).join(", ")}. ` : ""}${left ? (() => { const rs = [...new Map((c.watcherList || []).filter((w) => !(me.foundW || {})[w.id] && w.rift).map((w) => [w.rift.id, w.rift])).values()];
        return `${left} not yet found. Their signal${rs.length === 1 ? " comes" : "s come"} from ${rs.map((z) => `the rift near <button class="linkish" data-center="${z.center}">${esc(z.name)}</button> <button class="linkish" data-riftscout="${z.id}">(send a scout)</button>`).join(", ") || "the rifts"}.`; })() : ""}`; })()}` : "Transmissions on every band, louder each week."} When the Wardens wake, every Watcher still standing becomes a Node, a forge that sends out hunters.</p>
    <ol class="steps-list">${stepLi("now", "Destroy the Watchers while they're dormant: each is worth research, and one less Node later")}${stepLi("", "Put guns on your outer worlds, and build a fleet that can fight them")}</ol></div>`;
  if (c.stage === "stirring") return `<div class="card obj crisis"><h3 class="obj-h">The Wardens <span class="badge-status bad">Stirring</span></h3>
    <p class="small">A signal is coming out of the rifts: the Wardens, war machines of the old empires, wake in about ${Math.max(1, c.at - S.turn)} turn${c.at - S.turn === 1 ? "" : "s"}. They'll burn any world they reach, whoever's it is. Build warships, and put guns on your outer worlds.</p></div>`;
  const fighters = [me, ...S.factions.filter((f) => f.id !== me.id && me.met[f.id])].map((f) => ({ f, n: f.stats.wardens || 0 })).sort((a, b) => b.n - a.n);
  const table = `<table class="tbl"><tr><th>Fighting them</th><th>Machines destroyed</th></tr>${fighters.map(({ f, n }) => `<tr><td><span class="dot" style="background:${f.color}"></span>${f.id === me.id ? "You" : esc(f.name)}${f.alive ? "" : " †"}</td><td>${n}</td></tr>`).join("")}</table>`;
  if (c.stage === "dormant") return `<div class="card obj crisis"><h3 class="obj-h">The Wardens <span class="badge-status bad">Not yet over</span></h3>
    <p class="small">${c.by ? `${c.by === me.id ? "You" : me.met[c.by] ? esc(faction(S, c.by).name) : "A power you haven't met"} broke the Heart` : "The Heart is broken"}, and its waves have stopped. But <b>${c.nodes.length} Warden Node${c.nodes.length === 1 ? "" : "s"}</b> still stand${c.nodes.length === 1 ? "s" : ""}${nodeList ? `: ${nodeList}` : ""}. They keep sending hunters, and in <b>${Math.max(0, c.regrowAt - S.turn)} turn${c.regrowAt - S.turn === 1 ? "" : "s"}</b> a new, stronger Heart grows at one of them.</p>
    <ol class="steps-list">${stepLi("now", "Destroy every Node before the new Heart grows: when the last one falls, the Wardens are silent for good")}</ol>${coalitionHTML()}${table}</div>`;
  if (c.stage === "over") return `<div class="card obj crisis"><h3 class="obj-h">The Wardens <span class="badge-status good">Broken</span></h3>
    <p class="small">${c.by ? `${c.by === me.id ? "You" : me.met[c.by] ? esc(faction(S, c.by).name) : "A power you haven't met"} broke the Heart` : "The Heart is broken"}${S.crisis.over ? ` on turn ${S.crisis.over}` : ""}. Every machine went dark.</p>${table}</div>`;
  return `<div class="card obj crisis"><h3 class="obj-h">The Wardens <span class="badge-status bad">Awake</span></h3>
    <div class="kv small"><span>The Heart</span><span>${ibar(c.hull, c.max, "var(--bad)")} ${c.hull} of ${c.max} hull, at <button class="linkish" data-center="${c.heart}">${esc(c.place)}</button></span>
    <span>Waves</span><span>${c.wave} sent · the next in ${Math.max(0, c.nextWave - S.turn)} turn${c.nextWave - S.turn === 1 ? "" : "s"} · ${c.ships} machines out there</span>
    <span>Nodes</span><span>${c.nodes.length ? `<b class="bad">${c.nodes.length}</b>: ${nodeList}. The ones within ${CRISIS.shieldRange} hexes of the Heart shield it: nothing can harm it while they stand. Each sends hunters every ${CRISIS.nodeEvery} turns, and any left when the Heart falls will grow a new one` : "None: every world they burn becomes one"}</span>
    ${c.returns ? `<span>Returned</span><span class="bad">${c.returns} time${c.returns === 1 ? "" : "s"}: this Heart is stronger than the last</span>` : ""}
    <span>Truce</span><span>${c.truce ? "Holding: no power starts a new war while the Heart lives" : "None: wars go on"}</span></div>
    <ol class="steps-list">${stepLi("now", "Keep their waves off your worlds: a world with guns or warships in orbit can't be burned, only fought over")}${stepLi("", `Break the Heart: its guard must fall before it can be hit, it mends ${2 * (S.crisis.m || 1)} hull a turn, and it fires ${1 + (S.crisis.m || 1)} times a round`)}</ol>
    ${coalitionHTML()}${assaultHTML()}${table}
    <p class="small" style="margin-top:6px"><b class="good">Reward:</b> score for every machine destroyed; breaking the Heart is worth 30 more, and its wreck.</p></div>`;
}
/** The Mission tab: the directives under way (progress, deadline, reward), the backlog, and past directives. */
function missionHTML() {
  const D = ensureDirectives(S), A = authorityOf(S);
  let h = `<h2>Mission</h2><p class="small muted">Directives from ${esc(A.name)}: what your people ask of you, beyond winning. ${ACTIVE_MAX} at a time; each pays credits when it's done.</p>` + campaignHTML();
  h += `<h3>Under way</h3>`;
  if (!D.active.length) h += `<p class="small muted">None under way.${D.backlog.length ? " Take one on from the backlog below." : ` ${esc(A.name[0].toUpperCase() + A.name.slice(1))} will send more.`}</p>`;
  for (const d of D.active) {
    const p = progress(S, d), left = d.deadline - S.turn, total = Math.max(1, d.deadline - d.issued);
    const badge = left <= 1 ? ["Due now", "bad"] : left <= 3 ? ["Running out of time", "bad"] : p ? ["Under way", "good"] : ["Not started", ""];
    h += `<div class="card obj"><h3 class="obj-h">${esc(d.title)} <span class="badge-status ${badge[1]}">${badge[0]}</span>${d.campaign ? ` <span class="badge-status good">${esc(campaignDef(d.campaign).title)}</span>` : ""}${d.kind === "prototype" ? ` <span class="badge-status">Prototype</span>` : ""}</h3>
      <ol class="steps-list">${stepLi(p >= d.need ? "done" : "now", `${esc(d.title)}: ${p} of ${d.need}`)}${stepLi(p >= d.need ? "now" : "", `Report to ${esc(d.from || A.name)}: ${d.reward} credits`)}</ol>
      <div class="kv small"><span>Progress</span><span>${ibar(p, d.need, "var(--accent)")} ${p} of ${d.need}</span>
      <span>Deadline</span><span>${ibar(Math.max(0, left), total, "var(--gold)")} turn ${d.deadline} (${left} turn${left === 1 ? "" : "s"} left)</span></div>
      ${(() => { const op = opposition(S, d); return op ? `<div class="kv small" style="margin-top:6px"><span class="bad">Opposition</span><span>${ibar(op.progress, op.need, "var(--bad)")} ${esc(op.name)}: ${op.progress} of ${op.need}${op.alive ? "" : " (fallen)"}</span></div><p class="small"><b class="bad">Racing you:</b> ${esc(op.why)} If they reach ${op.need} before you reach ${d.need}, the directive is lost.</p>` : ""; })()}
      <p class="small" style="margin-top:6px"><b>How:</b> ${esc(howText(d))}</p>
      <p class="small"><b class="good">Success:</b> +${d.reward} credits. <b class="bad">Failure:</b> not done by turn ${d.deadline}, or the opposition gets there first; ${esc(d.from || A.name)} takes note.</p></div>`;
  }
  h += `<h3>Backlog</h3>`;
  if (!D.backlog.length) h += `<p class="small muted">Nothing waiting. With ${ACTIVE_MAX} directives under way, new ones wait here.</p>`;
  else {
    h += `<p class="small muted">Waiting their turn: the oldest moves up when a directive under way is finished, and its clock starts then. Or take one on now.</p>`;
    for (const d of D.backlog) h += `<div class="card"><h4>${esc(d.title)}</h4><div class="small">Received turn ${d.received} · ${esc(howText(d))}</div><div class="btn-row"><button class="btn small primary" data-accept="${d.id}">Take it on now</button></div></div>`;
  }
  h += `<h3>Past directives</h3>` + (D.history.length ? `<ul class="log">${D.history.slice().reverse().map((x) => `<li class="${x.result === "done" ? "good" : "bad"}"><b>${x.result === "failed" ? "✗ Not done" : x.result === "beaten" ? `✗ Beaten by ${esc(x.by)}` : "✓ Done"}</b> · turn ${x.turn} · ${esc(x.title)}</li>`).join("")}</ul>` : `<p class="small muted">None yet.</p>`);
  return h;
}
/** The campaign under way: its rival, its threads, the rival's gains, and the story so far. */
function campaignHTML() {
  const D = ensureDirectives(S), C = D.campaign;
  if (!C) return `<div class="card obj"><h3 class="obj-h">Campaigns <span class="badge-status">Turn 8</span></h3><p class="small">The first campaign begins at turn 8: a race against your nearest rival, with directives of its own. Three campaigns follow one another, and each brings new kinds of directives.</p></div>`;
  const def = campaignDef(C.id), R = faction(S, C.rival), known = player(S).met[C.rival];
  const status = C.over === "won" ? ["Won", "good"] : C.over === "lost" ? ["Lost", "bad"] : C.finale ? ["The finale", "good"] : ["Under way", ""];
  const next = CAMPAIGNS[C.i + 1];
  let h = `<div class="card obj"><h3 class="obj-h">Campaign ${C.i + 1} of ${CAMPAIGNS.length}: ${esc(def.title)} <span class="badge-status ${status[1]}">${status[0]}</span></h3>
    <p class="small">${esc(campaignText(S, def.premise))}</p>
    <div class="kv small"><span>Rival</span><span><span class="dot" style="background:${R ? R.color : "#888"}"></span>${esc(known && R ? R.name : "your nearest rival, not yet met")}</span>
    <span>Threads</span><span>${ibar(Math.min(C.threads.length, def.finaleAt), def.finaleAt, "var(--accent)")} ${C.threads.length} of ${def.finaleAt}: directives marked with this campaign's name turn them up; then the finale</span>
    ${C.over ? "" : `<span class="bad">Their gains</span><span>${ibar(Math.min(C.gains, def.finaleAt + 1), def.finaleAt + 1, "var(--bad)")} ${C.gains}${C.finale ? "" : `; the next in about ${Math.max(1, C.nextGain - S.turn)} turn${C.nextGain - S.turn === 1 ? "" : "s"}. Each thread you turn up sets them back two turns`}</span>`}</div>
    ${C.over ? `<p class="small">${next ? (C.endedAt != null ? `The next campaign, ${esc(next.title)}, begins about turn ${C.endedAt + 5}.` : `The next campaign, ${esc(next.title)}, begins five turns after this one ends.`) : "That was the last campaign. The directives go on."}</p>` : ""}</div>`;
  if ((D.past || []).length) h += `<details class="card small"><summary>Earlier campaigns (${D.past.length})</summary>${D.past.map((p) => `<p><b>${esc(campaignDef(p.id).title)}</b>: ${p.over === "won" ? "won" : "lost"}, ${p.threads} thread${p.threads === 1 ? "" : "s"}.</p>`).join("")}</details>`;
  return h;
}
/** Mission Success reports, one after another, after whatever report is showing. */
function showNextMission() {
  if (S && S.galEvent && !S.winner) { showGalEvent(); return true; }
  if (S && !S.winner && currentEnvoy(S)) { showEnvoy(); return true; }
  { const o = S && !S.winner && S.offers.find((x) => x.to === player(S).id && !x.shown); if (o) { showOffer(o); return true; } }
  const D = S && S.directives; if (!D || !D.reports.length) return false;
  const r = D.reports[0];
  if (r.result === "story") {
    modal(`<h2>${esc(r.title)}</h2><p class="small muted">Turn ${r.turn}</p><p style="white-space:pre-line">${esc(r.text)}</p><div class="btn-row"><button class="btn primary" id="mission-ok">Continue</button></div>`);
    $("mission-ok").onclick = () => { D.reports.shift(); closeModal(); save(); renderAll(); showNextMission(); };
    return true;
  }
  if (r.result === "beaten") {
    modal(`<h2>Directive lost</h2><h3 style="margin-top:0">${esc(r.title)}</h3><p class="small muted">Turn ${r.turn} · for ${esc(r.from)}</p>
      <p>${esc(r.by)} got there first: ${r.rivalNeed} of ${r.rivalNeed}, while you had ${r.progress} of ${r.need}. ${esc(r.from[0].toUpperCase() + r.from.slice(1))} takes note.</p>
      ${r.next ? `<p class="small"><b>Up next, from the backlog:</b> ${esc(r.next.join("; "))} (the Mission tab).</p>` : ""}
      <div class="btn-row"><button class="btn primary" id="mission-ok">Continue</button></div>`);
    $("mission-ok").onclick = () => { D.reports.shift(); closeModal(); save(); renderAll(); showNextMission(); };
    return true;
  }
  modal(`<h2>Mission success</h2><h3 style="margin-top:0">${esc(r.title)}</h3><p class="small muted">Turn ${r.turn} · ${r.turns} turn${r.turns === 1 ? "" : "s"} from directive to done · for ${esc(r.from)}</p>
    <h3>What was done</h3><ol class="steps-list">${stepLi("done", esc(r.title))}${stepLi("done", `Reported to ${esc(r.from)}`)}</ol>
    ${r.beat ? `<p class="small"><b>Against the opposition:</b> you got there first. ${esc(r.beat)}</p>` : ""}${r.thread ? `<p class="small"><b>Campaign:</b> ${esc(r.thread)}</p>` : ""}
    <h3>Reward</h3><ul class="small">${r.rewards.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    ${r.next ? `<p class="small"><b>Up next, from the backlog:</b> ${esc(r.next.join("; "))} (the Mission tab).</p>` : ""}
    <div class="btn-row"><button class="btn primary" id="mission-ok">Continue</button></div>`);
  $("mission-ok").onclick = () => { D.reports.shift(); closeModal(); save(); renderAll(); showNextMission(); };
  return true;
}
const ordinal = (n) => n + (n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th");
/** Relics: the ones you hold (and using them), and what's known of the others. */
function relicsHTML() {
  const me = player(S), mine = relicsOf(S, me.id);
  const others = Object.keys(S.relics || {}).filter((id) => { const o = relicOwner(S, id); return o && o !== me.id && me.met[o]; });
  const lost = Object.values(S.systems).filter((x) => x.relic && x.relicLost && me.explored[x.at]);
  if (!mine.length && !others.length && !lost.length) return `<h3>Relics</h3><p class="small muted">Relics of the old empires lie hidden in ruins (?) and anomalies (✦). The first fleet to end its turn at one recovers it.</p>`;
  let h = `<h3>Relics</h3>`;
  for (const r of mine) {
    const ready = !r.ready || S.turn >= r.ready;
    h += `<div class="card"><p class="small"><b class="gold">${esc(r.name)}</b>, kept at ${esc(S.systems[r.at].name)}. ${esc(r.text)}</p>`
      + (r.id === "chart" ? (r.used ? `<p class="small muted">Read on turn ${r.used}: the Outer Reach is open.</p>` : `<button class="btn primary" data-relic="chart">Read the Star Chart: open the Outer Reach</button>`)
      : r.id === "shard" ? (ready ? `<p class="small">Select a world of yours: its panel lists where the Shard can open a corridor.</p>` : `<p class="small muted">Spent until turn ${r.ready}.</p>`) : "") + `</div>`;
  }
  if (others.length) h += `<p class="small">${others.map((id) => `<b>${esc(faction(S, relicOwner(S, id)).name)}</b> holds ${esc(RELICS[id].name)} at ${esc(S.systems[S.relics[id].at].name)}`).join("; ")}. Take the world to take the relic.</p>`;
  if (lost.length) h += `<p class="small">${lost.map((x) => `${esc(RELICS[x.relic].name)} lies in the ruins of ${esc(x.name)}`).join("; ")}: the first fleet there recovers it.</p>`;
  return h;
}
/** Key sites: who holds each one you know of. */
function sitesHTML() {
  const me = player(S), list = siteSystems(S).filter((x) => me.explored[x.at]); if (!list.length) return "";
  return `<h3>Key sites</h3><ul class="mem small">${list.map((x) => { const K = SITES.kinds[x.site], who = x.colony ? x.colony.owner : null, ours = sitesFor(S, me.id, x.site).includes(x);
    return `<li><button class="linkish" data-selsys="${x.id}">${esc(x.name)}</button>: <b>${esc(K.name)}</b>, ${who ? (who === me.id ? "<span class=\"good\">yours</span>" : `held by ${esc(faction(S, who).name)}${ours ? " (shared with you)" : ""}`) : "unclaimed"}. <span class="muted">${esc(K.text)}</span></li>`; }).join("")}</ul>`;
}
function empireHTML() {
  const me = player(S), t = totals(S, me.id);
  const cols = coloniesOf(S, me.id).sort((a, b) => (b.colony.pop || 0) - (a.colony.pop || 0));
  let h = `<h2>${esc(me.name)}</h2><p class="small muted">${esc(FACTIONS.find((f) => f.id === me.id).trait)}: ${esc(FACTIONS.find((f) => f.id === me.id).traitText)}</p>
    <div class="yields"><span>Income <b>${fmt(t.cr)}</b></span><span>Upkeep <b>${fmt(t.upkeep)}</b></span><span>Score <b>${score(S, me.id)}</b></span><span>Fleet power <b>${militaryPower(S, me.id)}</b></span></div>
    ${focusHTML()}${relicsHTML()}${sitesHTML()}${musterHTML()}${marketHTML()}${protosHTML()}
    <h3>Worlds (${cols.length})</h3><table class="tbl"><tr><th>World</th><th>Pop</th><th>Ind</th><th>Sci</th><th>Building</th></tr>
    ${cols.map((sys) => { const y = yields(S, sys); return `<tr data-selsys="${sys.id}"><td>${sys.colony.capital ? "★ " : ""}${esc(sys.name)}${sys.colony.kind === "outpost" ? " <i>(outpost)</i>" : ""}</td><td>${sys.colony.pop || "–"}</td><td>${fmt(y.ind)}</td><td>${fmt(y.sci)}</td><td>${esc(sys.colony.queue[0] ? sys.colony.queue[0].name : sys.colony.kind === "colony" ? "—" : "")}</td></tr>`; }).join("")}</table>
    ${fleetListHTML(me)}
    ${admiralsHTML()}
    <h3>Rivals</h3><table class="tbl"><tr><th>Faction</th><th>Worlds</th><th>Score</th></tr>${S.factions.slice(1).map((F) => `<tr><td><span class="dot" style="background:${F.color}"></span>${me.met[F.id] ? esc(F.name) : "Unknown"}${F.alive ? "" : " †"}</td><td>${me.met[F.id] ? coloniesOf(S, F.id).length : "?"}</td><td>${me.met[F.id] ? score(S, F.id) : "?"}</td></tr>`).join("")}</table>`;
  return h;
}
/** An admiral: rank, name, wins, traits, and how far to the next. */
function admiralCard(a, mine) {
  const next = ADMIRAL_STEPS.find((n) => n > a.wins);
  return `<div class="card small adm"><b>${esc(admTitle(a))}</b> · ${a.wins} win${a.wins === 1 ? "" : "s"}${mine && next && a.traits.length < 3 ? ` · next promotion at ${next}` : ""}
    ${a.traits.length ? `<ul>${a.traits.map((t) => `<li><b>${esc(ADMIRAL_TRAITS[t].name)}:</b> ${esc(ADMIRAL_TRAITS[t].text)}</li>`).join("")}</ul>` : `<div class="muted">No traits yet: each is earned by winning battles.</div>`}</div>`;
}
/** The Empire tab's admirals: in command, in reserve, and those who fell. */
function admiralsHTML() {
  const me = player(S), all = admiralsOf(S, me.id), fallen = me.fallen || [];
  return `<h3>Admirals (${all.length} of ${admiralCap(S, me.id)})</h3>
    <p class="small muted">Named commanders. They win promotions and traits (at ${ADMIRAL_STEPS.join(", ")} wins), and can be lost with their fleets. You can keep two, and one more for every four worlds.</p>
    ${all.map(({ a, fleet }) => fleet ? `<button class="row" data-selfleet="${fleet.id}"><b>${esc(admTitle(a))}</b><span class="small muted"> · ${a.wins} win${a.wins === 1 ? "" : "s"}${a.traits.length ? " · " + a.traits.map((t) => ADMIRAL_TRAITS[t].name).join(", ") : ""} · ${esc(fleetName(fleet))}</span></button>`
      : `<div class="row"><b>${esc(admTitle(a))}</b><span class="small muted"> · in reserve: select a war fleet without an admiral to give them its command</span></div>`).join("") || `<p class="small muted">None.</p>`}
    ${fallen.length ? `<details class="small"><summary>The fallen (${fallen.length})</summary><ul>${fallen.map((x) => `<li>${esc(x.name)}, at ${esc(x.at)} on turn ${x.turn} (${x.wins} win${x.wins === 1 ? "" : "s"})</li>`).join("")}</ul></details>` : ""}`;
}
/** The empire's Focus: three points to share between industry, science, credits and defense. */
/** Send every fleet here, at once: the warships, or everything; and undo it this turn. */
function rallyHTML(sys) {
  const me = player(S), all = fleetsOf(S, me.id), elsewhere = all.filter((f) => f.at !== sys.at), war = elsewhere.filter(armed);
  const L = me.lastSendAll, undo = L && L.turn === S.turn && L.before.length;
  if (!elsewhere.length && !undo) return "";
  const n = (list) => list.reduce((t, f) => t + f.ships.length, 0);
  return `<h3>Send your ships here</h3><p class="small muted" style="margin-top:-4px">Every fleet sets out for ${esc(sys.name)} now, by the quickest way. Each sails on its own, at its own speed.</p>
    <div class="btn-row">${war.length ? `<button class="btn primary" data-sendall="war">Send all warships (${war.length} fleet${war.length === 1 ? "" : "s"}, ${n(war)} ships)</button>` : ""}${elsewhere.length > war.length || !war.length ? `<button class="btn" data-sendall="all">Send every ship (${elsewhere.length} fleet${elsewhere.length === 1 ? "" : "s"}, ${n(elsewhere)} ships)</button>` : ""}${undo ? `<button class="btn" data-sendundo>Undo the last send (${L.before.length} fleet${L.before.length === 1 ? "" : "s"})</button>` : ""}</div>`;
}
/** Muster points on a world or outpost of yours: which standing orders send new ships here, and buttons to set them. */
function musterHereHTML(sys) {
  const me = player(S), M = me.muster || {}, here = ["all", ...Object.keys(MUSTER_KINDS)].filter((k) => M[k] === sys.id);
  const label = (k) => (k === "all" ? "all new ships" : MUSTER_KINDS[k].toLowerCase());
  return `<h3>Muster point</h3><p class="small muted" style="margin-top:-4px">A standing order: new ships, wherever they're built, head here as soon as they're finished and join their kind waiting in orbit.</p>
    ${here.length ? `<p class="small"><b>Here:</b> ${here.map(label).join(", ")}.</p>` : ""}
    <div class="opts">${["all", ...Object.keys(MUSTER_KINDS)].map((k) => M[k] === sys.id ? `<button class="opt on" data-muster="${k}:" aria-pressed="true"><b>Stop sending ${esc(label(k))}</b></button>` : `<button class="opt" data-muster="${k}:${sys.id}"><b>Send ${esc(label(k))} here</b></button>`).join("")}</div>`;
}
/** The Empire tab's standing orders: where each kind of new ship goes. */
function musterHTML() {
  const me = player(S), M = me.muster || {}, places = coloniesOf(S, me.id).sort((a, b) => a.name.localeCompare(b.name));
  const sel = (k) => `<select data-musterset="${k}" aria-label="Muster point for ${k === "all" ? "all new ships" : MUSTER_KINDS[k]}"><option value="">${k === "all" ? "Stay where they're built" : "As for all ships"}</option>${places.map((x) => `<option value="${x.id}"${M[k] === x.id ? " selected" : ""}>${esc(x.name)}${x.colony.kind === "outpost" ? " (outpost)" : ""}</option>`).join("")}</select>`;
  return `<h3>Strategic orders: muster points</h3><p class="small muted">Where new ships go once they're built: a world or outpost of yours. They join their kind there. A kind's own order overrides the one for all ships.</p>
    <div class="muster-grid"><span><b>All new ships</b></span>${sel("all")}${Object.entries(MUSTER_KINDS).map(([k, n]) => `<span>${esc(n)}</span>${sel(k)}`).join("")}</div>`;
}
/** The exotics market: buy at the price, sell for less; each unit moves the price. */
function marketHTML() {
  const me = player(S), ex = coloniesOf(S, me.id).some((x) => x.colony.buildings.market), p = marketPrice(S), sp = sellPrice(S);
  return `<h3>The exotics market</h3><p class="small muted">Buy exotics at ${p} credits, or sell them for ${sp}. Every unit bought puts the price up a credit, every unit sold brings it down; it drifts back toward ${MARKET.base} a credit a turn.${ex ? "" : " <b>You need an Exchange on one of your worlds to deal here.</b>"}</p>
    <div class="opts"><button class="opt" data-mkt="1" ${!ex || me.credits < p ? "disabled" : ""}><b>Buy 1</b><span>${p} cr</span></button><button class="opt" data-mkt="5" ${!ex || me.credits < p * 5 ? "disabled" : ""}><b>Buy 5</b></button>
    <button class="opt" data-mkt="-1" ${!ex || me.exotics < 1 ? "disabled" : ""}><b>Sell 1</b><span>${sp} cr</span></button><button class="opt" data-mkt="-5" ${!ex || me.exotics < 1 ? "disabled" : ""}><b>Sell 5</b></button></div>`;
}
function focusHTML() {
  const me = player(S), fo = focusOf(S, me.id), left = FOCUS.points - focusUsed(S, me.id);
  return `<h3>Focus: ${FOCUS.points - left} of ${FOCUS.points} points</h3><p class="small muted">Where the empire puts its effort this turn, 2 points at most to one priority. Change it whenever you like.</p>
    <div class="card small">${Object.entries(FOCUS.kinds).map(([k, x]) => `<div class="focus-row"><span><b>${esc(x.name)}</b></span><button class="btn small" data-focus="${k}" data-n="${fo[k] - 1}" ${fo[k] <= 0 ? "disabled" : ""} aria-label="Less to ${esc(x.name)}">−</button><span class="pips">${[0, 1].map((i) => `<i class="${i < fo[k] ? "on" : ""}"></i>`).join("")}</span><button class="btn small" data-focus="${k}" data-n="${fo[k] + 1}" ${fo[k] >= 2 || left <= 0 ? "disabled" : ""} aria-label="More to ${esc(x.name)}">+</button><span class="muted">${esc(x.text)}</span></div>`).join("")}
    <div class="muted" style="margin-top:4px">${left ? `${left} point${left === 1 ? "" : "s"} unassigned.` : "Every point is in use."}</div></div>`;
}
/** Prototypes: unique upgrades from field tests (prototype directives) and campaign wins. */
function protosHTML() {
  const me = player(S), have = Object.keys(PROTOTYPES).filter((k) => proto(S, me.id, k));
  return `<h3>Prototypes (${have.length} of ${Object.keys(PROTOTYPES).length})</h3>` + (have.length ? `<ul class="small">${have.map((k) => `<li><b>${esc(PROTOTYPES[k].name)}:</b> ${esc(PROTOTYPES[k].text)}</li>`).join("")}</ul>`
    : `<p class="small muted">None yet. Your research arm sends field tests as directives (the Mission tab); carry one out and its prototype stays with you. Winning a campaign brings one too.</p>`);
}
function researchHTML() {
  const me = player(S), R = me.research, cur = researchItem(S, me.id), t = totals(S, me.id);
  let h = `<h2>Research</h2><p class="small muted">What improves ships is built into new ships at once. Ships already in service get it when they end a turn at a Drydock; a Shipyard fits the early systems (Deep sensors, Fold drives, Deflector shields).</p>`;
  h += cur ? `<p><b>${esc(cur.name)}</b>: ${Math.floor(R.progress)} / ${cur.cost}${t.sci ? ` · ${Math.ceil((cur.cost - R.progress) / t.sci)} turns` : ""}</p>${bar(R.progress, cur.cost)}` : `<p class="bad">Choose what to research next.${R.progress ? ` ${Math.floor(R.progress)} points are waiting.` : ""}</p>`;
  // Every technology done: the advances (all that's left) first.
  const techsLeft = availableTechs(S, me.id).length > 0 || TECHS.some((x) => !x.only && !R.done.includes(x.id));
  let techsHTML = ""; { const h0 = h; h = "";
  for (const field of ["Physics", "Industry", "Society"]) {
    h += `<h3>${field}</h3><div class="techs">` + TECHS.filter((x) => x.field === field && !x.only).map((x) => {
      const done = R.done.includes(x.id), can = availableTechs(S, me.id).some((a) => a.id === x.id);
      return `<button class="tech ${done ? "done" : can ? "can" : "locked"} ${R.current === x.id ? "cur" : ""}" ${can ? `data-tech="${x.id}"` : "disabled"}><b>${esc(x.name)}</b><span>${done ? "Done" : x.cost}</span><small>${esc(x.text)}${!done && !can ? ` Needs ${x.needs.map((n) => TECHS.find((y) => y.id === n).name).join(", ")}.` : ""}</small></button>`;
    }).join("") + `</div>`;
  }
  // Signature technologies: each people's own. Yours to research; another's only by taking a world with its hub.
  const sig = TECHS.filter((x) => x.only);
  h += `<h3>Signature technologies</h3><p class="small muted">Each people has one technology no one else can research. The others learn it only by capturing a world with its hub building (and the hub's world gives 2 science to whoever holds it).</p><div class="techs">` + sig.map((x) => {
    const F = FACTIONS.find((f) => f.id === x.only), mine = x.only === me.id, done = R.done.includes(x.id), can = availableTechs(S, me.id).some((a) => a.id === x.id), hub = BUILDINGS[x.hub];
    const seen = !mine && !done ? Object.values(S.systems).filter((y) => y.colony && y.colony.buildings[x.hub] && me.explored[y.at]).map((y) => y.name) : [];
    const note = done ? (mine ? "" : " Captured.") : mine ? (can ? ` Then build its ${hub.name} (keep it safe: whoever takes that world learns it).` : ` Needs ${x.needs.map((n) => TECHS.find((y) => y.id === n).name).join(", ")}.`) : ` Capture a world with a ${hub.name} to learn it.${seen.length ? ` Known at ${seen.join(", ")}.` : ""}`;
    return `<button class="tech ${done ? "done" : can ? "can" : "locked"} ${R.current === x.id ? "cur" : ""}" ${can ? `data-tech="${x.id}"` : "disabled"} style="border-left:4px solid ${F ? F.color : "var(--line)"}"><b>${esc(x.name)}</b><span>${done ? "Done" : mine ? x.cost : esc(F ? F.people : "")}</span><small>${esc(x.text.replace(/ Unique to this people.*$/, ""))}${esc(note)}</small></button>`;
  }).join("") + `</div>`;
  techsHTML = h; h = h0; }
  let advHTML = ""; { const h0 = h; h = "";
  // Advances: repeatable research, a level at a time.
  const advs = ADVANCES.map((a) => ({ a, it: advanceItem(S, me.id, a.id), lv: advLevel(S, me.id, a.id), open: has(S, me.id, a.needs) }));
  h += `<h3>Advances</h3><p class="small muted">Research them again and again: each level adds to the last, and costs a little more.</p><div class="techs">` + advs.map(({ a, it, lv, open }) => {
    const maxed = lv >= a.max, can = open && !maxed;
    return `<button class="tech ${maxed ? "done" : can ? "can" : "locked"} ${R.current === it.id ? "cur" : ""}" ${can ? `data-tech="${it.id}"` : "disabled"}><b>${esc(maxed ? a.name : it.name)}</b><span>${maxed ? `Level ${lv} (max)` : `${it.cost}${lv ? ` · has ${lv}/${a.max}` : ""}`}</span><small>${esc(a.text)}${!open ? ` Needs ${esc(TECHS.find((y) => y.id === a.needs).name)}.` : ""}</small></button>`;
  }).join("") + `</div>`;
  advHTML = h; h = h0; }
  h += techsLeft ? techsHTML + advHTML : `<p class="small good">Every technology is done. What's left are the advances: research them level by level.</p>` + advHTML + techsHTML;
  const pc = pacts(S, me.id), an = Object.values(S.systems).filter((x) => x.anomaly && me.explored[x.at]).length;
  h += `<h3>Other sources</h3><ul class="small"><li><b>Research pacts:</b> each trade treaty (up to ${SCIENCE.pactMax}) adds ${Math.round(SCIENCE.pactBonus * 100)}% to your science. You have ${pc}.</li>
    <li><b>Anomalies</b> (✦ on the map): a scout that ends its turn at one surveys it for about ${anomalyValue(S)} research; a Deep-space observatory studies one within ${SCIENCE.observatoryRange} hexes every ${SCIENCE.observatoryEvery} turns. ${an} known.</li>
    <li><b>Ruins</b>, and the wrecks of pirates and creatures you destroy (a crystal swarm ${WILDS.bounty.swarm.research}, a void leviathan ${WILDS.bounty.leviathan.research}, a pirate haven ${WILDS.bounty.haven.research}).</li></ul>`;
  return h;
}
/** What you know of the Wardens that this power doesn't: share it, piece by piece or all at once, for their regard. */
function intelHTML(F) {
  const me = player(S), items = wardenIntel(S, me.id, F.id); if (!items.length) return "";
  return `<div class="intel small"><b>Warden intelligence to share</b> <span class="muted">(each raises their regard)</span><ul class="mem">${items.map((x) => `<li>${esc(x.name)}: ${esc(x.text)} <button class="linkish" data-intel="${F.id}:${x.id}">Tell them (+${x.regard})</button></li>`).join("")}</ul>${items.length > 1 ? `<button class="btn small" data-intel="${F.id}:all">Tell them everything (+${items.reduce((t, x) => t + x.regard, 0)})</button>` : ""}</div>`;
}
/** The bar's "Share what you know": every power you've met, and what you could tell each. */
function showIntelShare() {
  const me = player(S), rows = S.factions.filter((F) => F.alive && F.id !== me.id && me.met[F.id]).map((F) => ({ F, items: wardenIntel(S, me.id, F.id) })).filter((r) => r.items.length);
  modal(`<h1>Share what you know</h1><p>Tell the other powers what you've learned of the Wardens. Each piece raises their regard for you, and helps them prepare.</p>
    ${rows.length ? `<ul class="mem">${rows.map(({ F, items }) => `<li><b style="color:${F.color}">${esc(F.name)}</b>: ${items.map((x) => esc(x.name.toLowerCase())).join(", ")} <button class="btn small" data-intelall="${F.id}">Tell them (+${items.reduce((t, x) => t + x.regard, 0)})</button></li>`).join("")}</ul>
      <div class="btn-row"><button class="btn primary" id="intel-everyone">Tell everyone everything</button><button class="btn" id="intel-close">Close</button></div>` : `<p class="muted">You've told everyone everything you know.</p><div class="btn-row"><button class="btn" id="intel-close">Close</button></div>`}`);
  const done = (n, g) => { toast(`Shared with ${n} power${n === 1 ? "" : "s"}: their regard rises ${g} in all.`); save(); renderAll(); };
  for (const b of document.querySelectorAll("#modal-body [data-intelall]")) b.onclick = () => { const r = shareIntel(S, me.id, b.dataset.intelall); if (!r.error) { done(1, r.regard); showIntelShare(); } };
  if ($("intel-everyone")) $("intel-everyone").onclick = () => { let n = 0, g = 0; for (const { F } of rows) { const r = shareIntel(S, me.id, F.id); if (r.ok) { n++; g += r.regard; } } done(n, g); closeModal(); };
  $("intel-close").onclick = closeModal;
}
/** Influence on demand: gifts, sweetened proposals, tribute, denouncing, and asking a power to join your war. */
function influenceHTML(F) {
  const me = player(S), r = me.relations[F.id], price = marketPrice(S);
  const gifts = [25, 50, 100, 200].filter((c) => me.credits >= c).map((c) => `<button class="opt" data-gift="${F.id}:${c}:0"><b>${c} credits</b><span>+${giftRegard(S, me.id, F.id, c)}</span></button>`)
    .concat([1, 3].filter((x) => me.exotics >= x).map((x) => `<button class="opt" data-gift="${F.id}:0:${x}"><b>${x} exotic${x === 1 ? "" : "s"}</b><span>+${giftRegard(S, me.id, F.id, x * price)}</span></button>`));
  let h = `<details class="small influence"><summary><b>Influence</b>: gifts, terms, pressure</summary>`;
  h += `<p class="muted" style="margin:6px 0 2px">A gift raises their regard (the number shown). Gifts given close together count for less.</p>${gifts.length ? `<div class="opts">${gifts.join("")}</div>` : `<p class="muted">Nothing to give right now.</p>`}`;
  // Proposals they'd turn down now, and what would change their mind.
  const props = r.status === "war" ? ["peace"] : [r.treaty ? null : "trade", r.allied ? null : "alliance", r.patrol ? null : "patrol"].filter(Boolean);
  const names = { peace: "peace", trade: "a trade treaty", alliance: "an alliance", patrol: "a patrol pact" };
  const hints = props.map((w) => [w, acceptHint(S, me.id, F.id, w)]);
  h += `<p style="margin:8px 0 2px"><b>Would they accept?</b></p><ul class="mem">${hints.map(([w, k]) => `<li>${names[w][0].toUpperCase() + names[w].slice(1)}: ${k.yes ? `<span class="good">likely yes</span>` : `<span class="bad">not yet</span> (they'd want ${k.short} more regard) <button class="linkish" data-sweet="${F.id}:${w}" ${me.credits < k.sweeten ? "disabled" : ""}>Sweeten it with ${k.sweeten} credits and propose</button>`}</li>`).join("")}</ul>`;
  // Pressure.
  const T = INFLUENCE.tribute, weak = militaryPower(S, F.id) < militaryPower(S, me.id) * T.weaker, wait = F.relations[me.id].lastTribute && S.turn - F.relations[me.id].lastTribute < T.every;
  if (r.status !== "war") h += `<div class="btn-row"><button class="btn small" data-tribute="${F.id}" ${!weak || wait ? "disabled" : ""} title="${weak ? `They pay ${Math.round(T.share * 100)}% of their treasury, or refuse. Either way they resent it (${T.regard}).` : "Only from a power whose fleet is far weaker than yours"}">Demand tribute</button>${wait ? `<span class="muted">asked on turn ${F.relations[me.id].lastTribute}</span>` : weak ? "" : `<span class="muted">needs a far stronger fleet than theirs</span>`}</div>`;
  const others = S.factions.filter((X) => X.alive && X.id !== me.id && X.id !== F.id && me.met[X.id] && F.relations[X.id]);
  if (others.length) {
    const D = INFLUENCE.denounce;
    h += `<div class="btn-row"><label>Denounce <select id="dn-${F.id}" aria-label="Rival to denounce to ${esc(F.name)}">${others.map((X) => `<option value="${X.id}">${esc(X.name)}</option>`).join("")}</select> to them</label><button class="btn small" data-denounce="${F.id}" title="${esc(F.name)} thinks less of that rival (${D.them}); the rival thinks less of you (${D.target}).">Denounce</button></div>`;
    const wars = others.filter((X) => atWar(S, me.id, X.id) && !atWar(S, F.id, X.id) && !allied(S, F.id, X.id));
    h += wars.map((X) => { const p = joinWarPrice(S, me.id, F.id, X.id); return `<div class="btn-row"><button class="btn small" data-joinwar="${F.id}:${X.id}" ${p === null || me.credits < (p || 0) ? "disabled" : ""}>Ask them to join the war on ${esc(X.name)}${p ? ` (${p} credits)` : ""}</button>${p === null ? `<span class="muted">they don't like you enough</span>` : ""}</div>`; }).join("");
  }
  return h + `</details>`;
}
function diplomacyHTML() {
  const me = player(S);
  let h = `<h2>Diplomacy</h2>`;
  const offers = S.offers.filter((o) => o.to === me.id);
  for (const o of offers) {
    const F = faction(S, o.from);
    h += `<div class="offer">${tokenOf(F.id, F.color, 40)}<p><b style="color:${F.color}">${esc(F.name)}</b> ${o.what === "peace" ? "offers peace." : o.what === "patrol" ? "proposes a pirate patrol pact: your warships guard each other's worlds from raiders, and you share pirate bounties." : "proposes a trade treaty: +3 credits a turn each."}</p><div class="btn-row"><button class="btn primary" data-offer="${S.offers.indexOf(o)}:yes">Accept</button><button class="btn" data-offer="${S.offers.indexOf(o)}:no">Decline</button></div></div>`;
  }
  const met = S.factions.filter((F) => F.id !== me.id && me.met[F.id]);
  if (!met.length) h += `<p class="muted">You haven't met anyone yet. Send out scouts.</p>`;
  for (const F of met) {
    const r = me.relations[F.id], them = F.relations[me.id];
    const mood = !F.alive ? "gone" : attitude(S, F.id), P = PERSONALITIES[F.id] || {}, mem = (them.memory || []).slice(-5).reverse();
    h += `<div class="dip"><h3 class="dip-h">${peopleArt(F.id, F.color, 40)}<span>${esc(F.name)}${F.alive ? "" : " †"}</span></h3>
      <p class="small"><b>${esc((P.leader || "").replace(/^./, (c) => c.toUpperCase()))}</b> · ${esc(P.title || "")}: ${esc(P.text || "")}</p>
      <p class="small">${r.status === "war" ? `<b class="bad">At war</b> for ${r.turnsAtWar} turn${r.turnsAtWar === 1 ? "" : "s"}` : r.allied ? "<b class=\"good\">Allied</b>" : "<b>At peace</b>"}${r.treaty ? " · trading" : ""} · they are <b class="mood-${mood}">${mood}</b> (${Math.round(them.score)}). ${esc(FACTIONS.find((x) => x.id === F.id).trait)}. Worlds ${coloniesOf(S, F.id).length}${(() => { const all = coloniesOf(S, F.id), known = all.filter((x) => me.explored[x.at]); return known.length < all.length ? ` (${known.length} charted by you${known.length ? `: <button class="linkish" data-center="${known[0].at}">show</button>` : ""})` : ""; })()}, fleet power ${militaryPower(S, F.id)}.</p>
      ${mem.length ? `<p class="small muted" style="margin:4px 0 2px">They remember that you:</p><ul class="small mem">${mem.map((m) => { const i = (them.memory || []).indexOf(m), cost = F.alive ? amendsCost(S, me.id, F.id, i) : null;
        return `<li class="${m.d >= 0 ? "good" : "bad"}">${esc(m.text)} <span class="muted">(turn ${m.turn}, ${m.d >= 0 ? "+" : "−"}${Math.abs(m.d)})</span>${m.forgiven ? ` <span class="good">· forgiven</span>` : cost !== null ? ` <button class="linkish" data-amends="${F.id}:${i}" ${me.credits < cost ? "disabled" : ""} title="Pay ${cost} credits to make up for it: +${Math.round(-m.d * INFLUENCE.amends.back)} regard">Make amends (${cost} credits)</button>` : ""}</li>`; }).join("")}</ul>` : ""}
      ${F.alive ? intelHTML(F) + influenceHTML(F) : ""}
      ${F.alive ? `<div class="btn-row">${r.status === "war" ? `<button class="btn" data-dip="${F.id}:peace">Propose peace</button>` : `<button class="btn" data-dip="${F.id}:${r.treaty ? "endTrade" : "trade"}">${r.treaty ? "End the trade treaty" : "Propose trade"}</button><button class="btn" data-dip="${F.id}:${r.allied ? "endAlliance" : "alliance"}">${r.allied ? "End the alliance" : "Propose an alliance"}</button><button class="btn" data-dip="${F.id}:${r.patrol ? "endPatrol" : "patrol"}" title="Your warships guard each other's worlds from raiders, and you share pirate bounties">${r.patrol ? "End the pirate patrol pact" : "Propose a pirate patrol pact"}</button><button class="btn danger" data-dip="${F.id}:war">${r.allied ? "Break the alliance: war" : "Declare war"}</button>`}</div>` : ""}</div>`;
  }
  return h;
}
let logFilter = "all";
function logHTML() {
  const me = player(S);
  const mine = S.log.filter((l) => !l.fid || l.fid === me.id || l.kind === "war" || l.kind === "victory" || ((l.kind === "diplo" || l.kind === "contact") && l.text.includes(me.name)));
  // Discoveries: every one, from the first turn. Everything: the latest 80 entries.
  const found = mine.filter((l) => l.fid === me.id && DISCOVERY.includes(l.kind));
  const rows = logFilter === "discovery" ? found : mine.slice(-150);
  // In order: oldest first, under a heading for each turn; the panel opens scrolled to the latest.
  let body = "", turn = null;
  for (const l of rows) {
    if (l.turn !== turn) { if (turn !== null) body += "</ul>"; turn = l.turn; body += `<h3 class="log-turn">Turn ${l.turn}</h3><ul class="log">`; }
    body += `<li class="${l.kind}">${esc(l.text)}</li>`;
  }
  if (turn !== null) body += "</ul>";
  return `<h2>Log</h2><div class="btn-row"><button class="btn small ${logFilter === "all" ? "primary" : ""}" data-logf="all">Everything</button><button class="btn small ${logFilter === "discovery" ? "primary" : ""}" data-logf="discovery">Discoveries (${found.length})</button></div>` + body;
}

// ---------- the panel's buttons ----------
function bindChrome() {
  // The Empire tab's muster-point menus.
  $("panel").addEventListener("change", (e) => {
    const el = e.target.closest("[data-musterset]"); if (!el || !S) return;
    const r = setMuster(S, player(S).id, el.dataset.musterset, el.value || null);
    if (r.error) toast(r.error, true); else { toast(el.value ? `New ${el.dataset.musterset === "all" ? "ships" : MUSTER_KINDS[el.dataset.musterset].toLowerCase()} will head for ${S.systems[el.value].name}.` : "Muster point cleared."); save(); renderAll(); }
  });
  $("panel").addEventListener("toggle", (e) => { const d = e.target; if (d.dataset && d.dataset.fold) { if (d.open) openFolds.add(d.dataset.fold); else openFolds.delete(d.dataset.fold); } }, true);
  $("panel").addEventListener("click", (e) => {
    const b = e.target.closest("button, tr[data-selsys]"); if (!b || !S) return;
    const d = b.dataset, me = player(S);
    if (d.logf) { logFilter = d.logf; renderPanel(); return; }
    if (d.focus) { const r = setFocus(S, me.id, d.focus, +d.n); if (r.error) toast(r.error, true); save(); renderAll(); return; }
    if (d.assign) { const r = assignAdmiral(S, sel.id, d.assign); if (r.error) toast(r.error, true); save(); renderAll(); return; }
    if (d.relieve !== undefined) { relieveAdmiral(S, sel.id); save(); renderAll(); return; }
    if (d.minego) { const r = setDestination(S, sel.id, d.minego); if (r.error) toast(r.error, true); else { const fd = fieldAt(S, d.minego); toast(`Off to the ${MINING.kinds[fd.kind].name.toLowerCase()}${r.turns ? `: ${r.turns} turn${r.turns === 1 ? "" : "s"}` : ""}. It starts mining when it gets there.`); } save(); renderAll(); return; }
    if (d.riftscout !== undefined) { const z = riftZones(S).find((x) => x.id === +d.riftscout); if (z) scoutTheRifts([z]); return; }
    if (d.power !== undefined) { const r = useAdmiralPower(S, sel.id); if (r.error) toast(r.error, true); else toast(`${ADMIRAL_POWERS[r.id].name}: ${ADMIRAL_POWERS[r.id].text}`); save(); renderAll(); return; }
    if (d.stance) { setStance(S, sel.id, d.stance); toast(`${STANCES[d.stance].name}: ${STANCES[d.stance].text}`); save(); renderAll(); return; }
    if (d.accept) { const r = acceptDirective(S, d.accept); if (r.error) toast(r.error, true); else toast("Directive taken on: its clock starts now."); checkDirectives(S); save(); renderAll(); showNextMission(); return; }
    if (d.center) { centerOn(d.center); draw(); return; }
    if (d.selfleet) { select({ kind: "fleet", id: d.selfleet }); const f = S.fleets[d.selfleet]; if (f) { centerOn(f.at); draw(); } return; }
    if (d.selsys) { select({ kind: "system", id: d.selsys }); centerOn(S.systems[d.selsys].at); draw(); return; }
    if (d.build) { const [k, id] = d.build.split(":"); const r = enqueue(S, sel.id, k, id); if (r.error) toast(r.error, true); }
    else if (d.deq !== undefined) dequeue(S, sel.id, +d.deq);
    else if (d.rush !== undefined) { const r = rush(S, sel.id); if (r.error) toast(r.error, true); }
    else if (d.move !== undefined) { moveMode = !moveMode; if (moveMode) toast("Click where to send this fleet. Esc cancels."); }
    else if (d.stop !== undefined) { S.fleets[sel.id].explore = false; setDestination(S, sel.id, S.fleets[sel.id].at); }
    else if (d.explore !== undefined) { const r = setExplore(S, sel.id, d.explore === "on"); if (r.error) toast(r.error, true); else if (d.explore === "on") toast(r.none ? "Nothing left in reach to explore." : "Exploring on its own: it charts the nearest unknown space, surveys anomalies, and comes home to refuel."); }
    else if (d.coalition !== undefined) { const hex = ($("co-target") || {}).value; const r = callCoalition(S, me.id, hex, d.coalition === "pay"); if (r.error) toast(r.error, true); else toast(`The coalition is called: ${r.members} power${r.members === 1 ? "" : "s"} send ${r.ships} ships${r.cost ? `, for ${r.cost} credits` : ""}.`); }
    else if (d.beacon !== undefined) { const r = buildBeacon(S, me.id, sel.id); if (r.error) toast(r.error, true); else toast("The Rift beacon is lit: the sector is open."); }
    else if (d.repair !== undefined) { const r = sendForRepairs(S, sel.id, d.repair === "1"); if (r.error) toast(r.error, true); else { toast(`${r.ships} damaged ship${r.ships === 1 ? "" : "s"} ${r.withdrawing ? "withdraw, then head" : "head"} for repairs at ${r.to}${d.repair === "1" ? ", and will rejoin the fleet" : ""}.`); if (r.split) sel = { kind: "fleet", id: r.fleet }; } }
    else if (d.withdraw !== undefined) { const r = setWithdraw(S, sel.id, d.withdraw !== "off"); if (r.error) toast(r.error, true); else toast(d.withdraw === "off" ? "It stays and fights." : "Withdrawing: it breaks off after the first exchange."); }
    else if (d.detach !== undefined) {
      const counts = {}; for (const el of document.querySelectorAll("[data-detach-n]")) counts[el.dataset.detachN] = Math.min(+el.max, Math.max(0, Math.floor(+el.value) || 0));
      const r = detachShips(S, sel.id, counts);
      if (r.error) toast(r.error, true);
      else if (d.detach === "withdraw") { const w = setWithdraw(S, r.fleet); sel = { kind: "fleet", id: r.fleet }; toast(w.error ? w.error : `${r.ships} ship${r.ships === 1 ? "" : "s"} detached: they withdraw after the first exchange; the rest fight on.`, !!w.error); }
      else { sel = { kind: "fleet", id: r.fleet }; moveMode = true; toast(`${r.ships} ship${r.ships === 1 ? "" : "s"} detached. Click where to send them: a world, or an enemy fleet.`); }
    }
    else if (d.burn !== undefined) { const f = S.fleets[sel.id], r = setBurn(S, f.id, !f.burn); if (r.error) toast(r.error, true); else toast(f.burn ? "Burning hard: faster, at a cost in fuel." : "Cruising: back to normal speed."); }
    else if (d.sentry !== undefined) { const f = S.fleets[sel.id]; f.sentry = !f.sentry; if (f.sentry) { f.explore = false; nextIdle(); } }
    else if (d.settle !== undefined) { const since = mark(), at = S.fleets[sel.id].at, nm = S.systems[S.sysAt[at]].name, r = settle(S, sel.id, { depot: d.settle === "depot" }); if (!r.error) reportSince(`${nm}`, since); if (r.error) toast(r.error, true); else { toast(`${S.systems[S.sysAt[at]].name} is yours.`); if (!S.fleets[sel.id]) sel = { kind: "system", id: S.sysAt[at] }; } }
    else if (d.invade !== undefined) {
      const since = mark(), o = invasionOdds(S, sel.id), nm = S.systems[S.sysAt[S.fleets[sel.id].at]].name, r = invade(S, sel.id);
      if (r.error) toast(r.error, true);
      else { reportSince(`Invasion of ${nm}`, since); if (report) report.lines.unshift(`Your troops ${o.troops} against their defense ${o.defense}: ${r.taken ? "the landing takes the world." : "the landing fails, and the transports are lost."}`); }
      if (!S.fleets[sel.id]) sel = null;
    }
    else if (d.muster !== undefined) { const [k, id] = d.muster.split(":"); const r = setMuster(S, me.id, k, id || null); if (r.error) toast(r.error, true); else toast(id ? `New ${k === "all" ? "ships" : MUSTER_KINDS[k].toLowerCase()} will head for ${S.systems[id].name}.` : `New ${k === "all" ? "ships" : MUSTER_KINDS[k].toLowerCase()} will stay where they're built.`); }
    else if (d.obuy) { const r = buildAtOutpost(S, me.id, sel.id, d.obuy); if (r.error) toast(r.error, true); else toast(`${BUILDINGS[d.obuy].name} built.`); }
    else if (d.depot !== undefined) { const r = buildDepot(S, me.id, sel.id); if (r.error) toast(r.error, true); else toast("Fuel depot built: the outpost gives supply."); }
    else if (d.mkt) { const r = tradeExotics(S, me.id, +d.mkt); if (r.error) toast(r.error, true); else toast(`${r.credits < 0 ? "Bought" : "Sold"} ${r.units} exotic${r.units === 1 ? "" : "s"} for ${Math.abs(r.credits)} credits.`); }
    else if (d.relic) { const r = useRelic(S, me.id, d.relic); if (r.error) toast(r.error, true); else { toast(`The Outer Reach is open: ${r.systems} new systems beyond the rim.`); draw(); } }
    else if (d.shard) { const r = useRelic(S, me.id, "shard", { from: sel.id, to: d.shard }); if (r.error) toast(r.error, true); else toast(`A new corridor: ${S.systems[sel.id].name} to ${S.systems[d.shard].name}.`); }
    else if (d.todock) { const r = sendToDrydock(S, sel.id, d.todock === "old"); if (r.error) toast(r.error, true); else { toast(`${r.ships} ship${r.ships === 1 ? "" : "s"} on the way to the drydock at ${r.dock}${r.turns ? `: ${r.turns} turn${r.turns === 1 ? "" : "s"}` : ""}.`); if (r.split) sel = { kind: "fleet", id: r.fleet }; } }
    else if (d.alldock !== undefined) { const r = sendAllToDrydock(S, me.id); toast(r.ships ? `${r.ships} out-of-date ship${r.ships === 1 ? "" : "s"} from ${r.fleets} fleet${r.fleets === 1 ? "" : "s"} on the way to drydock.` : "Nothing to send: no drydock can take them, or they're already on the way.", !r.ships); }
    else if (d.autorefit !== undefined) { me.autoRefit = !me.autoRefit; toast(me.autoRefit ? "Standing order: idle fleets with out-of-date ships go to the nearest drydock." : "Standing order cancelled: fleets go for refits only when you send them."); }
    else if (d.deepstation !== undefined) { const r = foundStation(S, sel.id); if (r.error) toast(r.error, true); else { toast(`${r.name} is built.`); sel = { kind: "system", id: r.id }; } }
    else if (d.sendall) { const sys = S.systems[sel.id], r = sendAllTo(S, me.id, sys.at, d.sendall);
      toast(r.fleets ? `${r.fleets} fleet${r.fleets === 1 ? "" : "s"} (${r.ships} ships) on the way to ${sys.name}${r.turns ? `: the last arrives in ${r.turns} turn${r.turns === 1 ? "" : "s"}` : ""}.${r.unreachable ? ` ${r.unreachable} can't find a way there.` : ""}` : r.unreachable ? `None of your fleets can find a way to ${sys.name}.` : "They're all here already.", !r.fleets); }
    else if (d.sendundo !== undefined) { const r = undoSendAll(S, me.id); toast(r.error || `Undone: ${r.fleets} fleet${r.fleets === 1 ? "" : "s"} back to what ${r.fleets === 1 ? "it was" : "they were"} doing.`, !!r.error); }
    else if (d.depotraid !== undefined) { const r = raidDepot(S, sel.id); if (r.error) toast(r.error, true); else toast("Depot raided: your tanks are full, and theirs are dry."); }
    else if (d.gate) { const nm = S.systems[d.gate].name, r = engineGate(S, sel.id, d.gate); if (r.error) toast(r.error, true); else { toast(`Through the gate: the fleet is at ${nm}.`); centerOn(S.fleets[sel.id].at); } }
    else if (d.barrage) { const r = barrage(S, sel.id, d.barrage); if (r.error) toast(r.error, true); else toast(`Barrage: the ${BUILDINGS[d.barrage].name.toLowerCase()} is gone${r.wrecked ? `, with ${r.wrecked} ship${r.wrecked > 1 ? "s" : ""} in its yards` : ""}.`); }
    else if (d.merge) { const r = mergeFleets(S, sel.id, d.merge); if (r.error) toast(r.error, true); }
    else if (d.mergeall !== undefined) { const f = S.fleets[sel.id]; let n = 0; for (const o of fleetsAt(S, f.at).filter((o) => o.owner === me.id && o.id !== f.id)) if (!mergeFleets(S, f.id, o.id).error) n++; toast(`${n} fleet${n === 1 ? "" : "s"} joined this one.`); }
    else if (d.split) { const [t, n] = d.split.split(":"); const r = splitFleet(S, sel.id, t, n || 1); if (r.error) toast(r.error, true); else { toast(`${r.moved} ${SHIPS[t].name.toLowerCase()}${r.moved === 1 ? "" : "s"} split off into a new fleet.`); sel = { kind: "fleet", id: r.fleet }; } }
    else if (d.tech) setResearch(S, me.id, d.tech);
    else if (d.intel) { const [fid, id] = d.intel.split(":"); const r = shareIntel(S, me.id, fid, id); if (r.error) toast(r.error, true); else toast(`Shared: their regard rises ${r.regard}.`); }
    else if (d.gift) { const [fid, c, x] = d.gift.split(":"); const r = giveGift(S, me.id, fid, { credits: +c, exotics: +x }); if (r.error) toast(r.error, true); else toast(`Gift sent: their regard rises ${r.regard}.`); }
    else if (d.amends) { const [fid, i] = d.amends.split(":"); const r = makeAmends(S, me.id, fid, +i); if (r.error) toast(r.error, true); else toast(`Amends made: +${r.regard} regard.`); }
    else if (d.sweet) { const [fid, what] = d.sweet.split(":"); const r = proposeSweetened(S, me.id, fid, what); if (r.error) toast(r.error, true); else toast(r.accepted ? "They accepted." : "They took the gift, but still said no.", !r.accepted); }
    else if (d.tribute) { const r = exactTribute(S, me.id, d.tribute); if (r.error) toast(r.error, true); else toast(r.accepted ? `They paid ${r.credits} credits in tribute.` : "They refused.", !r.accepted); }
    else if (d.denounce) { const about = document.getElementById("dn-" + d.denounce).value, r = denounce(S, me.id, about, d.denounce); if (r.error) toast(r.error, true); else toast(`You denounced ${faction(S, about).name}.`); }
    else if (d.joinwar) { const [fid, enemy] = d.joinwar.split(":"); const r = askJoinWar(S, me.id, fid, enemy); if (r.error) toast(r.error, true); else toast(`${faction(S, fid).name} declared war on ${faction(S, enemy).name}${r.price ? `, for ${r.price} credits` : ""}.`); }
    else if (d.dip) {
      const [fid, what] = d.dip.split(":");
      const since = mark(), F = faction(S, fid);
      if (what === "war") { if (b.dataset.armed !== "1") { b.dataset.armed = "1"; b.textContent = "Click again to declare war"; return; } declareWar(S, me.id, fid); reportSince(`War with ${F.name}`, since); if (report) report.lines.push(`Their worlds and fleets are fair targets now, and yours are theirs. Peace can be proposed from the Diplomacy tab; they'll consider it once the war has cost them.`); }
      else {
        const r = propose(S, me.id, fid, what);
        if (r.error) toast(r.error, true);
        else { reportSince(what === "peace" ? `Peace with ${F.name}?` : what === "trade" ? `A trade treaty with ${F.name}?` : what === "patrol" ? `A pirate patrol pact with ${F.name}?` : what === "endPatrol" ? `The patrol pact with ${F.name}` : `Trade with ${F.name}`, since);
          report = report || { title: F.name, lines: [] };
          if (what === "endTrade") report.lines.push(`The trade treaty with ${F.name} is over: +3 credits a turn less for each of you.`);
          else if (what === "patrol" && r.accepted) report.lines.push(`A pirate patrol pact: your warships and theirs guard each other's worlds from raiders, and each of you gets half the bounty when the other destroys a pirate ship.`);
          else if (what === "endPatrol") report.lines.push(`The pirate patrol pact with ${F.name} is over.`);
          else if (what === "endAlliance") report.lines.push(`The alliance with ${F.name} is over. They won't forget it soon.`);
          else if (what === "alliance" && r.accepted) report.lines.push(`If either of you is attacked, the other joins the war, and you see what their worlds see.`);
          else if (!r.accepted) report.lines.push(`${F.name} refuse${what === "peace" ? ": the war goes on" : ""}. ${F.relations[me.id].score < 0 ? "They don't trust you yet." : "Ask again later."}`); }
      }
    } else if (d.offer) {
      const [i, ans] = d.offer.split(":"); answerOffer(+i, ans); return;
    } else return;
    checkDirectives(S); save(); renderAll(); if (report) showReport(); else showNextMission();
  });
  document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { tab = b.dataset.tab; seeTab(tab); renderTabs(); renderPanel(); renderCoach(); }));
  $("coach").addEventListener("click", coachClick);
  $("steps").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b || !S) return;
    if (b.dataset.show) showMe(b.dataset.show);
    else if (b.hasAttribute("data-steps-off")) { S.tutorial.on = false; save(); renderSteps(); toast("Checklist hidden. The Menu brings it back."); }
  });
  $("end-turn").addEventListener("click", doEndTurn);
  $("zoom-in").addEventListener("click", () => zoomBy(1.25));
  $("zoom-out").addEventListener("click", () => zoomBy(0.8));
  $("home").addEventListener("click", () => { if (S) { centerOn(S.systems[player(S).capital].at); draw(); } });
  $("menu").addEventListener("click", () => showMenu());
  if ($("music-btn")) $("music-btn").addEventListener("click", (e) => { e.stopPropagation(); music.prefs.on = !music.prefs.on; music.gaveUp = false; savePrefs(); music.started = true; musicUpdate(); });
  renderMusicNow();
  $("next").addEventListener("click", nextIdle);
  // On a phone: more room for the panel (a smaller map), or back again.
  $("to-panel").addEventListener("click", () => { const app = $("app"), big = app.classList.toggle("panel-big"); $("to-panel").textContent = big ? "▲" : "▼"; $("to-panel").setAttribute("aria-label", big ? "A bigger map" : "A bigger panel"); setTimeout(() => draw(), 50); });
  document.addEventListener("keydown", (e) => {
    if (!S || e.target.closest("input, textarea, select") || !$("modal").hidden) return;
    if (e.key === "Escape") { moveMode = false; renderPanel(); draw(); }
    if (e.key === "Enter" && !e.repeat) doEndTurn();
    if ((e.key === "m" || e.key === "M") && sel && sel.kind === "fleet") { moveMode = !moveMode; renderPanel(); draw(); }
    if (e.key === "n" || e.key === "N") nextIdle();
  });
}
function idleThings() {
  const me = player(S);
  return [...fleetsOf(S, me.id).filter((f) => !f.path.length && !f.sentry && !f.explore && !miningNow(S, f)).map((f) => ({ kind: "fleet", id: f.id, at: f.at })),
    ...coloniesOf(S, me.id).filter((x) => x.colony.kind === "colony" && !x.colony.queue.length).map((x) => ({ kind: "system", id: x.id, at: x.at }))];
}
let nextIdx = 0;
function nextIdle() {
  const list = idleThings(); if (!list.length) { toast("Everyone has orders."); return; }
  const it = list[nextIdx++ % list.length]; select({ kind: it.kind, id: it.id }); centerOn(it.at); draw();
}
function doEndTurn() {
  if (!S) return;
  if (S.winner) { showEnd(); return; }   // the game's over: show the result (and the way back, if you retired)
  const me = player(S);
  // Nothing chosen: with technologies left, you choose; with only advances left, the cheapest goes on by itself (and
  // with nothing left at all, the turn simply ends).
  if (!me.research.current && availableTechs(S, me.id).length) { tab = "research"; renderTabs(); renderPanel(); toast("Choose what to research first.", true); return; }
  if (!me.research.current) { const a = availableAdvances(S, me.id).sort((x, y) => x.cost - y.cost)[0]; if (a && setResearch(S, me.id, a.id).ok) toast(`Every technology is done: researching ${a.name} now (an advance). Change it on the Research tab.`); }
  const before = { cols: coloniesOf(S, me.id).length, log: S.log.length };
  $("end-turn").disabled = true; $("end-turn").textContent = "Thinking…";
  const snapshot = JSON.stringify(S);   // if the turn fails partway, the game goes back to this
  // A trace of the turn, kept in the browser as it runs: if the page freezes, the next load says where it stopped.
  const trace = (st) => { try { localStorage.setItem("dominion.turnTrace", JSON.stringify({ turn: S.turn, step: st, at: Date.now() })); } catch {} };
  onTurnStep((st) => trace(`moving, fighting and the computer players' turns: ${st}`));
  setTimeout(() => {
    let step = "starting the turn";
    try {
      S.offers = S.offers.filter((o) => S.turn - o.turn < 3);
      step = "moving, fighting and the computer players' turns"; endTurn(S, aiTurn);
      step = "directives"; trace(step); if (!S.winner) directivesTurn(S);
      step = "the Wardens"; trace(step); if (!S.winner) crisisTurn(S);
      step = "pirates and creatures"; trace(step); if (!S.winner) wildsTurn(S);
      step = "traders"; trace(step); if (!S.winner) tradersTurn(S);
      step = "new sectors"; trace(step); if (!S.winner) sectorsTurn(S);
      step = "corridors"; trace(step); if (!S.winner) corridorsTurn(S);
      step = "galactic events"; trace(step); if (!S.winner) eventsTurn(S);
      step = "envoys"; trace(step); if (!S.winner) envoysTurn(S);
    } catch (e) {
      try { localStorage.removeItem("dominion.turnTrace"); } catch {}
      const err = logError(`end turn: ${step}`, e);
      S = JSON.parse(snapshot);   // back to before End turn: nothing half-done
      $("end-turn").textContent = "End turn"; $("end-turn").disabled = false;
      try { renderAll(); } catch (e2) { logError("redrawing after a failed turn", e2); }
      modal(`<h1>Something went wrong</h1><p>The turn couldn't finish (it failed during <b>${esc(step)}</b>). Your game is back exactly where it was before you pressed End turn, so nothing is lost.</p>
        <p class="small muted">${esc(err.message)}</p>
        <p>Please download a bug report and send it in: it has the error and your save, so the problem can be played back and fixed. You can try End turn again, or change your orders first.</p>
        <div class="btn-row"><button class="btn primary" id="err-dl">Download a bug report</button><button class="btn" id="err-close">Back to the game</button></div>`);
      $("err-dl").onclick = () => downloadBugReport(`End turn failed during ${step}`); $("err-close").onclick = closeModal;
      return;
    }
    $("end-turn").textContent = "End turn";
    try { localStorage.removeItem("dominion.turnTrace"); } catch {}   // it finished
    save(); musicUpdate();
    // News: what happened to you this turn.
    const news = S.log.slice(before.log).filter((l) => l.fid === me.id || l.kind === "victory" || l.sector || (l.kind === "war" && (l.text.includes(me.name))) || ((l.kind === "diplo" || l.kind === "contact") && l.text.includes(me.name))).filter((l) => !l.text.startsWith("Charted ") && l.kind !== "turn");
    if (sel && sel.kind === "fleet" && !S.fleets[sel.id]) sel = null;
    renderAll();
    if (S.winner) { showEnd(); return; }
    // A report of the turn, when anything happened to you: the books first, then the rest; charted systems are counted.
    const charted = S.log.slice(before.log).filter((l) => l.fid === me.id && l.text.startsWith("Charted ")).length;
    const go = () => {
      if (news.length || charted) {
        const books = S.log.slice(before.log).find((l) => l.fid === me.id && l.kind === "turn");
        report = { title: `Turn ${S.turn - 1}: what happened`, lines: [...news.map((l) => l.text), ...(charted ? [`${charted} new system${charted === 1 ? "" : "s"} charted (see the Log).`] : []), ...(books ? [books.text] : [])] };
        showReport();
      } else showNextMission();
    };
    // Battles first, as they happened; then the turn's report; then any event and directive reports.
    if (S.battleReports && S.battleReports.length) showBattle(go); else go();
  }, 30);
}

// ---------- battles, exchange by exchange ----------
/** The first battle report waiting: both sides' ships and every roll, stepped through, then the result. */
function showBattle(then) {
  const B = S.battleReports && S.battleReports[0]; if (!B) { then(); return; }
  const me = player(S).id, n = B.events.length;
  let shown = 0;
  const unitName = (u) => { if (u.fid === "wardens") return u.type === "heart" ? "The Heart" : `Warden ${u.name.toLowerCase()}`; const who = u.fid === me ? "Your" : faction(S, u.fid).name.replace(/^The /, ""); return u.type === "guns" ? `${who} orbital guns at ${u.name.replace(/'s orbital guns$/, "")}` : `${who} ${u.name.toLowerCase()}`; };
  const hullAt = (k) => B.units.map((u, i) => Math.max(0, u.hull - B.events.slice(0, k).filter((e) => e.t === i).reduce((t, e) => t + e.dmg, 0)));
  const icon = (u) => (u.type === "guns" ? `<svg width="22" height="22" viewBox="-13.5 -13.5 27 27" aria-hidden="true"><circle r="7" fill="${faction(S, u.fid).color}" fill-opacity=".3" stroke="${faction(S, u.fid).color}" stroke-width="1"/><path d="M0 -7 V-12 M7 0 H12 M0 7 V12 M-7 0 H-12" stroke="${faction(S, u.fid).color}" stroke-width="1"/></svg>` : shipSVG(u.type, faction(S, u.fid).color, 22, u.fid));
  const sideHTML = (fids, hull, title) => `<div class="bside"><h3>${title}</h3>${B.units.map((u, i) => fids.includes(u.fid) ? `<div class="bunit ${hull[i] <= 0 ? "dead" : ""}">${icon(u)}<span>${esc(unitName(u))}${u.stance && u.stance !== "balanced" ? ` <i class="small muted">(${esc(STANCES[u.stance].name.toLowerCase())})</i>` : ""}</span><span class="pips">${Array.from({ length: u.max }, (_, k) => `<i class="${k < hull[i] ? "on" : ""}"></i>`).join("")}</span></div>` : "").join("")}</div>`;
  const draw = () => {
    const hull = hullAt(shown), done = shown >= n;
    const mine = [me], theirs = B.sides.filter((x) => x !== me);
    const lines = B.events.slice(0, shown).map((e, k) => {
      const a = B.units[e.a], t = B.units[e.t], killed = e.hit && hullAt(k + 1)[e.t] <= 0 && hullAt(k)[e.t] > 0;
      const head = k === 0 || B.events[k - 1].round !== e.round ? `<li class="bround">Exchange ${e.round + 1}</li>` : "";
      return `${head}<li class="${e.hit ? (a.fid === me ? "good" : "bad") : "muted"}${k === shown - 1 ? " now" : ""}">${esc(unitName(a))} fires on ${esc(unitName(t).replace(/^Your /, "your "))}: <span class="dice">${e.dice.map((d) => `<span class="die">${d}</span>`).join("")}</span> ${e.dice.reduce((x, y) => x + y, 0)} against ${e.need}${e.ctr ? ` <span class="small" title="It's built to beat this kind of ship: +${COUNTER.bonus} to hit">(counter)</span>` : ""}${e.ambush ? ` <span class="small" title="A cloaked ship's first shot: +${DETECT.ambush} to hit">(from cloak)</span>` : ""}: <b>${e.hit ? (killed ? "destroyed!" : `hit, −${e.dmg}`) : "miss"}</b></li>`;
    }).join("");
    const lostMine = (B.lost || {})[me] || 0, lostTheirs = Object.entries(B.lost || {}).filter(([f]) => f !== me).reduce((t, [, x]) => t + x, 0);
    const gunsOut = B.silenced ? (B.silenced === me ? ` <b class="bad">Your orbital guns are knocked out:</b> they can't be repaired while enemy warships hold the orbit.` : ` <b class="good">Their orbital guns are knocked out:</b> the orbit is yours while you hold it. Bring troop transports to invade, or a barrage to bring down what they've built.`) : "";
    const result = (B.won === "won" ? `<b class="good">Victory.</b> You lost ${lostMine} ship${lostMine === 1 ? "" : "s"}; they lost ${lostTheirs}.` : B.won === "lost" ? `<b class="bad">Defeat.</b> You lost ${lostMine} ship${lostMine === 1 ? "" : "s"}; they lost ${lostTheirs}.` : `<b>No clear winner.</b> You lost ${lostMine}; they lost ${lostTheirs}. The fight goes on next turn if both sides stay.`) + gunsOut;
    modal(`<h1>Battle at ${esc(B.at)}</h1><p class="small muted">Turn ${B.turn} · ${esc(B.sides.map((f) => f === me ? "you" : faction(S, f).name).join(" against "))} · each shot is 3d6 at or under the gunner's skill</p>
      ${(B.why || []).map((w) => `<p class="small"><b>Why your ships were here:</b> ${w.n} ship${w.n === 1 ? "" : "s"} (${esc(w.types.map((t) => SHIPS[t].name.toLowerCase()).join(", "))}) ${{ muster: "newly built, on their way to your muster point", refit: "on the way to a drydock for a refit", repair: "on the way to be repaired", rejoin: "repaired, on the way back to their fleet" }[w.auto] || "on a standing order"}${w.to ? ` at ${esc(w.to)}` : ""}. Their route ran through here. Routes for standing orders now steer round enemy fleets you can see.</p>`).join("")}
      <div class="battle">${sideHTML(mine, hull, "Your side")}${sideHTML(theirs, hull, esc(theirs.map((f) => faction(S, f).name).join(", ")))}</div>
      <ol class="blog-list">${lines || `<li class="muted">The fleets close. Three exchanges of fire.</li>`}</ol>
      ${(B.admirals || []).length ? `<p class="small muted">Commanding: ${B.admirals.map((x) => `${x.fid === me ? "yours, " : `${esc(faction(S, x.fid).name)}, `}<b>${esc(x.name)}</b>${x.traits.length ? ` (${esc(x.traits.join(", "))})` : ""}`).join("; ")}</p>` : ""}
      ${done ? `<p>${result}</p>${(B.news || []).map((t) => `<p class="small"><b>${esc(t)}</b></p>`).join("")}` : ""}
      <div class="btn-row">${done ? `<button class="btn primary" id="b-ok">Continue</button>` : `<button class="btn primary" id="b-next">Next shot</button><button class="btn" id="b-round">Finish the exchange</button><button class="btn" id="b-all">Skip to the result</button>`}</div>`);
    const L = document.querySelector(".blog-list"); if (L) L.scrollTop = L.scrollHeight;
    if (done) $("b-ok").onclick = () => { S.battleReports.shift(); save(); closeModal(); renderAll(); showBattle(then); };
    else {
      $("b-next").onclick = () => { shown++; draw(); };
      $("b-round").onclick = () => { const r = B.events[shown].round; while (shown < n && B.events[shown].round === r) shown++; draw(); };
      $("b-all").onclick = () => { shown = n; draw(); };
    }
  };
  draw();
}

// ---------- galactic events ----------
function showGalEvent() {
  const e = currentEvent(S); if (!e) return;
  modal(`<h1>${esc(e.title)}</h1><p style="white-space:pre-line">${esc(e.text)}</p>
    <div class="ev-opts">${e.options.map((o) => `<button class="ev-opt" data-ev="${o.id}"><b>${esc(o.label)}</b><small>${esc(o.does)}</small></button>`).join("")}</div>`);
  document.querySelectorAll("[data-ev]").forEach((b) => b.onclick = () => {
    const r = chooseEvent(S, b.dataset.ev); save();
    modal(`<h1>${esc(r.title)}</h1><p class="small muted">Your choice: ${esc(r.choice)}</p><p>${esc(r.text)}</p><div class="btn-row"><button class="btn primary" id="ev-ok">Continue</button></div>`);
    $("ev-ok").onclick = () => { closeModal(); renderAll(); showNextMission(); };
  });
}

// ---------- envoys: the rivals' messages ----------
/** A people's hex token (with its painted portrait, when one's been uploaded), or nothing for those without one
 * (pirates, traders, the Wardens). */
const tokenOf = (fid, color, size) => (FACTIONS.some((f) => f.id === fid) ? `<span class="envoy-tok">${peopleArt(fid, color, size)}</span>` : "");
/** What an offer asks, in words. */
const offerText = (o) => (o.what === "peace" ? "offers peace." : o.what === "patrol" ? "proposes a pirate patrol pact: your warships guard each other's worlds from raiders, and you share pirate bounties." : "proposes a trade treaty: +3 credits a turn each.");
/** An offer from another power, as a pop-up: accept, decline, or leave it for later on the Diplomacy tab. */
function showOffer(o) {
  o.shown = true; save();
  const F = faction(S, o.from), P = PERSONALITIES[F.id] || {}, head = { peace: "An offer of peace", patrol: "A patrol pact", trade: "A trade treaty" }[o.what] || "An offer";
  modal(`<p class="small muted envoy-kicker"><span class="dot" style="background:${F.color}"></span>${esc(head)} · from ${esc(F.name)}</p>
    <div class="envoy-head">${tokenOf(F.id, F.color, 88)}<div><h1>${esc(P.leader ? P.leader[0].toUpperCase() + P.leader.slice(1) : F.name)}</h1><p class="small muted" style="margin-top:-6px">${esc(F.name)}</p></div></div>
    <blockquote class="envoy">${esc(F.name)} ${esc(offerText(o))}</blockquote>
    <div class="ev-opts"><button class="ev-opt" data-offerpop="yes"><b>Accept</b></button><button class="ev-opt" data-offerpop="no"><b>Decline</b></button><button class="ev-opt" data-offerpop="later"><b>Decide later</b><small>It waits on the Diplomacy tab.</small></button></div>`);
  document.querySelectorAll("[data-offerpop]").forEach((b) => b.onclick = () => {
    const ans = b.dataset.offerpop; closeModal();
    if (ans === "later") { renderAll(); showNextMission(); return; }
    answerOffer(S.offers.indexOf(o), ans);
  });
}
/** Accept or decline offer i (the Diplomacy tab's buttons and the pop-up's): then what came of it. */
function answerOffer(i, ans) {
  const o = S.offers[i]; if (!o) return;
  const since = mark(), F = faction(S, o.from); if (ans === "yes") propose(S, o.from, o.to, o.what); S.offers.splice(i, 1);
  const own = F.name.endsWith("s") ? `${F.name}'` : `${F.name}'s`; reportSince(`${own} offer`, since); report = report || { title: `${own} offer`, lines: [] };
  if (ans !== "yes") report.lines.push(`You decline ${own} offer of ${o.what === "peace" ? "peace: the war goes on" : o.what === "patrol" ? "a patrol pact" : "a trade treaty"}.`);
  checkDirectives(S); save(); renderAll(); if (report) showReport(); else showNextMission();
}
function showEnvoy() {
  const m = currentEnvoy(S); if (!m) return;
  const head = { ransom: "A ransom", tribute: "A demand for tribute", trader: "A merchant's offer", hello: "First contact", demand: "A demand", warn: "A warning", alliance: "An offer of alliance", joint: "A call to war", gift: "A gift", war: "A declaration of war", callToArms: "A call to arms" }[m.kind];
  modal(`<p class="small muted envoy-kicker"><span class="dot" style="background:${m.color}"></span>${esc(head)} · from ${esc(m.name)} · they are ${esc(m.attitude)}</p>
    <div class="envoy-head">${tokenOf(m.from, m.color, 88)}<div><h1>${esc(m.leader[0].toUpperCase() + m.leader.slice(1))}</h1><p class="small muted" style="margin-top:-6px">${esc(m.title)}</p></div></div>
    <blockquote class="envoy">${esc(m.text)}</blockquote>
    <div class="ev-opts">${m.options.map((o) => `<button class="ev-opt" data-env="${o.id}"><b>${esc(o.label)}</b><small>${esc(o.does)}</small></button>`).join("")}</div>`);
  document.querySelectorAll("[data-env]").forEach((b) => b.onclick = () => {
    const r = answerEnvoy(S, b.dataset.env); save();
    modal(`<div class="envoy-head">${tokenOf(m.from, m.color, 56)}<div><h1>${esc(r.name)}</h1><p class="small muted">Your answer: ${esc(r.choice)}</p></div></div><p>${esc(r.text)}</p><div class="btn-row"><button class="btn primary" id="env-ok">Continue</button></div>`);
    $("env-ok").onclick = () => { closeModal(); renderAll(); showNextMission(); };
  });
}

// ---------- reports: what a choice led to, in a pop-up ----------
let report = null;
const mark = () => S.logSeq || 0;
function reportSince(title, since) {
  const me = player(S);
  const lines = S.log.filter((l) => l.id > since && (!l.fid || l.fid === me.id || l.text.includes(me.name))).map((l) => l.text);
  report = { title, lines };
}
function showReport() {
  const r = report;
  modal(`<h2>${esc(r.title)}</h2>${r.lines.map((t) => `<p>${esc(t)}</p>`).join("") || `<p class="muted">Nothing more came of it.</p>`}<div class="btn-row"><button class="btn primary" id="report-ok">Continue</button></div>`);
  $("report-ok").onclick = () => { report = null; closeModal(); renderAll(); showNextMission(); };
}

// ---------- dialogs ----------
function modal(html) { $("modal-body").innerHTML = html; $("modal").hidden = false; }
function closeModal() { $("modal").hidden = true; }
function showNewGame(canContinue, preset) {
  modal(`<h1>Fracture Lines: Dominion</h1>
    <p class="lede">The old empires are breaking along the corridors. Lead a people of the Fracture Lines from one world to an empire: explore, settle, trade, research and fight, turn by turn.</p>
    ${canContinue ? `<div class="btn-row"><button class="btn primary" id="ng-continue">Continue your game</button></div>` : ""}
    <h3>Choose your people</h3><div class="factions">${FACTIONS.map((f, i) => `<label class="fac"><input type="radio" name="fac" value="${f.id}" ${i === 0 ? "checked" : ""}><span class="fac-tok">${peopleArt(f.id, f.color, 46)}</span><span><b>${esc(f.name)}</b><small><b>${esc(f.trait)}:</b> ${esc(f.traitText)}</small>${(() => { const T = TECHS.find((x) => x.only === f.id); return T ? `<small><b>${esc(T.name)}</b> (signature tech): ${esc(T.text.replace(/ Unique to this people.*$/, ""))}</small>` : ""; })()}<small class="muted">${esc(LOOKS[f.id] || "")}</small></span></label>`).join("")}</div>
    <div class="ng-row">
      <label>Galaxy <select id="ng-size"><option value="small">Small</option><option value="medium" selected>Medium</option><option value="large">Large</option><option value="vast">Vast</option></select></label>
      <label>Game <select id="ng-mode"><option value="standard" selected>Standard: 200 turns</option><option value="open">Open: no end</option></select></label>
      <label>Rivals <select id="ng-rivals"><option>1</option><option>2</option><option selected>3</option><option>4</option></select></label>
      <label>Difficulty <select id="ng-diff"><option value="easy">Easy</option><option value="normal" selected>Normal</option><option value="hard">Hard</option></select> <span class="small muted" id="ng-custom" hidden>(Custom)</span></label>
      <label>Seed <input type="text" id="ng-seed" placeholder="random" size="10"></label>
    </div>
    <details class="ng-ai"><summary class="small"><b>Computer players</b> <span class="muted">· what the difficulty switches on (change any)</span></summary>
      <label class="small">Strength <select id="ng-ai-strength"><option value="0.7">Gentle (0.7×)</option><option value="1">Standard (1×)</option><option value="1.35">Fierce (1.35×)</option></select> <span class="muted">fleet size, and how readily they go to war</span></label>
      ${Object.entries(AI_OPTIONS).map(([k, o]) => `<label class="ai-opt"><input type="checkbox" data-aiopt="${k}"><span><b>${esc(o.name)}</b><small class="muted">${esc(o.text)}</small></span></label>`).join("")}
    </details>
    <label>Pirates and creatures <select id="ng-wilds">${Object.entries(WILD_LEVELS).map(([k, v]) => `<option value="${k}" ${k === "light" ? "selected" : ""}>${v.name}</option>`).join("")}</select></label>
    <label class="small check-line"><input type="checkbox" id="ng-crisis" checked> A late-game crisis: around turn 110 the Wardens, old war machines, wake in the rifts and come for every world</label>
    <label class="small check-line"><input type="checkbox" id="ng-collapses" checked> Corridor collapses: now and then a corridor fails (with a few turns' warning), and scouts chart new routes around it</label>
    <label class="small check-line"><input type="checkbox" id="ng-sectors" checked> New sectors: from turn ${SECTORS.first}, new space opens beyond the rim, each sector with its own character (an open game keeps growing, every ${SECTORS.every} turns)</label>
    <label class="small check-line"><input type="checkbox" id="ng-steps" ${canContinue ? "" : "checked"}> Guide me through my first game, step by step</label>
    <div class="btn-row"><button class="btn primary" id="ng-start">Begin</button><button class="btn" id="ng-guide">New here? The starter guide</button><button class="btn" id="ng-load">Load a saved game</button></div>
    <p class="small sg-links"><a href="strategy.html" target="_blank" rel="noopener">Strategy guide: how to win</a> · <a href="peoples.html" target="_blank" rel="noopener">The peoples</a> · <a href="tokens.html" target="_blank" rel="noopener">Printable ship tokens</a></p>
    <p class="small muted">Version: ${esc(VERSION)}</p>`);
  // The difficulty sets the computer players' options; change any and it's Custom.
  const setAi = (o) => { $("ng-ai-strength").value = String(o.strength); document.querySelectorAll("[data-aiopt]").forEach((b) => { b.checked = !!o[b.dataset.aiopt]; }); };
  const readAi = () => ({ strength: +$("ng-ai-strength").value, ...Object.fromEntries([...document.querySelectorAll("[data-aiopt]")].map((b) => [b.dataset.aiopt, b.checked])) });
  const markCustom = () => { const P = AI_PRESETS[$("ng-diff").value], o = readAi(); $("ng-custom").hidden = Object.keys(P).every((k) => P[k] === o[k]); };
  setAi(AI_PRESETS.normal);
  $("ng-diff").onchange = () => { setAi(AI_PRESETS[$("ng-diff").value]); markCustom(); };
  $("ng-ai-strength").onchange = markCustom; document.querySelectorAll("[data-aiopt]").forEach((b) => { b.onchange = markCustom; });
  if (preset) {
    $("ng-seed").value = preset.seed; $("ng-size").value = preset.size; $("ng-rivals").value = String(preset.rivals); $("ng-diff").value = preset.difficulty; $("ng-mode").value = preset.mode || "standard"; $("ng-crisis").checked = !preset.crisisOff; $("ng-sectors").checked = !preset.sectorsOff; $("ng-collapses").checked = !preset.collapsesOff; if (preset.wilds) $("ng-wilds").value = preset.wilds;
    const r = document.querySelector(`input[name="fac"][value="${preset.player}"]`); if (r) r.checked = true;
    setAi({ ...(AI_PRESETS[preset.difficulty] || AI_PRESETS.normal), ...(preset.ai || {}) }); markCustom();
  }
  if ($("ng-continue")) $("ng-continue").onclick = () => { try { startGame(JSON.parse(store.get())); } catch { toast("That save couldn't be read.", true); } };
  // The Begin button names the people you'll play, so a stray tap while scrolling the list (on a phone) shows at once.
  const nameStart = () => { const r = document.querySelector('input[name="fac"]:checked'), F = r && FACTIONS.find((f) => f.id === r.value); if (F) $("ng-start").textContent = `Begin as ${F.name}`; };
  document.querySelectorAll('input[name="fac"]').forEach((r) => r.addEventListener("change", nameStart)); nameStart();
  $("ng-start").onclick = () => {
    const seedText = $("ng-seed").value.trim();
    const st = newGame({ seed: seedText ? (/^\d+$/.test(seedText) ? +seedText : seedText) : undefined, size: $("ng-size").value, rivals: +$("ng-rivals").value,
      difficulty: $("ng-diff").value, player: document.querySelector('input[name="fac"]:checked').value, mode: $("ng-mode").value, crisis: $("ng-crisis").checked, sectors: $("ng-sectors").checked, collapses: $("ng-collapses").checked, wilds: $("ng-wilds").value, ai: readAi() });
    if ($("ng-steps").checked) st.tutorial = { on: true, guide: true, ack: {}, seen: {} };
    startGame(st); save();
  };
  $("ng-guide").onclick = () => showStarter(canContinue);
  $("ng-load").onclick = () => showLoad(() => showNewGame(canContinue));
}
// The starter guide: what the game is and how a turn goes, before the first game.
const ICONS = {
  goal: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="22" fill="none" stroke="#5ec8e0" stroke-width="3"/><circle cx="32" cy="32" r="12" fill="none" stroke="#5ec8e0" stroke-width="3"/><circle cx="32" cy="32" r="4" fill="#f0c85a"/></svg>`,
  turn: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M50 32a18 18 0 1 1-6-13.4" fill="none" stroke="#5ec8e0" stroke-width="4" stroke-linecap="round"/><path d="M44 8v12h12" fill="none" stroke="#f0c85a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  world: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6 54 19v26L32 58 10 45V19z" fill="rgba(30,40,70,.6)" stroke="#5e7ab8" stroke-width="2"/><circle cx="32" cy="32" r="11" fill="#5fa86a"/><circle cx="32" cy="32" r="16" fill="none" stroke="#3d7fbf" stroke-width="3"/></svg>`,
  ships: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 50 54 14" stroke="rgba(110,200,230,.7)" stroke-width="3" stroke-dasharray="6 5"/><circle cx="10" cy="50" r="6" fill="#4a8fc4"/><circle cx="54" cy="14" r="6" fill="#d0a25a"/><path d="M40 34l-14-7 4 7-4 7z" fill="#3d7fbf" stroke="#000" stroke-width="1"/></svg>`,
  battle: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="20" width="16" height="16" rx="3" fill="#dfe7f7"/><rect x="26" y="28" width="16" height="16" rx="3" fill="#dfe7f7"/><rect x="44" y="18" width="16" height="16" rx="3" fill="#dfe7f7"/><circle cx="16" cy="28" r="2" fill="#070a12"/><circle cx="31" cy="33" r="2" fill="#070a12"/><circle cx="37" cy="39" r="2" fill="#070a12"/><circle cx="48" cy="22" r="2" fill="#070a12"/><circle cx="52" cy="26" r="2" fill="#070a12"/><circle cx="56" cy="30" r="2" fill="#070a12"/></svg>`,
  win: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M20 10h24v14a12 12 0 0 1-24 0z" fill="#f0c85a"/><path d="M20 14H10a8 8 0 0 0 10 10M44 14h10a8 8 0 0 1-10 10" fill="none" stroke="#f0c85a" stroke-width="3"/><path d="M32 36v10M22 54h20" stroke="#f0c85a" stroke-width="4" stroke-linecap="round"/></svg>`,
};
function showStarter(canContinue) {
  const card = (icon, title, body) => `<div class="sg-card"><div class="sg-icon">${ICONS[icon]}</div><div><h3>${title}</h3>${body}</div></div>`;
  modal(`<div class="starter"><h1>Fracture Lines: Dominion</h1>
    <p class="lede">A strategy game of empires in the Fracture Lines galaxy. You start with one world, a scout, a frigate and a colony ship. Everything else, you build.</p>
    <div class="sg-grid">
      ${card("goal", "Your goal", `<p>Grow from one world into the strongest people in the galaxy. Win by <b>conquest</b>, by building the <b>Corridor Engine</b>, or with the <b>best score</b> at turn ${RULES.maxTurns}.</p>`)}
      ${card("turn", "How a turn goes", `<p>Give your orders, then press <b>End turn</b>. Everyone moves at once; then worlds grow, build and research.</p>`)}
      ${card("world", "Worlds", `<p>Click a world to see it. Population makes <b>industry</b> (to build), <b>science</b> (to research) and <b>credits</b> (to pay upkeep). Each world has its own build queue.</p>`)}
      ${card("ships", "Ships and moving", `<p>Click your fleet, then <b>right-click</b> where it should go (or press <b>Move</b>). Dashed lines are <b>corridors</b>: one move takes you all the way along one.</p>`)}
      ${card("battle", "Battles", `<p>Fleets of peoples at war fight when they meet. Each warship rolls three dice and hits on its skill or less. Take worlds with troop transports.</p>`)}
      ${card("win", "Your first ten turns", `<p>Pick research. Build a scout or a factory. Send the scout into the dark. Fly the colony ship to a good world and found a colony. The <b>First steps</b> list in the game walks you through it.</p>`)}
    </div>
    <div class="sg-keys"><span><kbd>Drag</kbd> pan</span><span><kbd>Scroll</kbd> zoom</span><span><kbd>Click</kbd> select</span><span><kbd>Right-click</kbd> move</span><span><kbd>N</kbd> next idle</span><span><kbd>Enter</kbd> end turn</span></div>
    <div class="btn-row"><button class="btn primary big" id="sg-first">Start my first game</button><button class="btn" id="sg-choose">Choose my own settings</button>${canContinue ? `<button class="btn" id="sg-continue">Continue your game</button>` : ""}</div>
    <p class="small muted">The first game is set up to learn on: the Concord, a small galaxy, two easy rivals, and the First steps checklist.</p>
    <p class="small sg-links"><a href="strategy.html" target="_blank" rel="noopener">Strategy guide: how to win</a> · <a href="peoples.html" target="_blank" rel="noopener">The peoples</a> · <a href="tokens.html" target="_blank" rel="noopener">Printable ship tokens</a></p></div>`);
  $("sg-first").onclick = () => { const st = newGame({ player: "concord", size: "small", rivals: 2, difficulty: "easy" }); st.tutorial = { on: true, guide: true, ack: {}, seen: {} }; startGame(st); save(); };
  $("sg-choose").onclick = () => showNewGame(canContinue);
  if ($("sg-continue")) $("sg-continue").onclick = () => { try { startGame(JSON.parse(store.get())); } catch { toast("That save couldn't be read.", true); } };
}

// First steps: a checklist that ticks itself off as the player does each thing.
function stepsList() {
  const me = player(S), cols = coloniesOf(S, me.id);
  return [
    { id: "research", label: "Choose what to research", done: !!me.research.current || me.research.done.length > 0 },
    { id: "build", label: "Build something at your capital", done: cols.some((x) => x.colony.queue.length) || me.stats.built > 0 },
    { id: "scout", label: "Send your scout into the dark", done: !!(S.tutorial && S.tutorial.scouted) || S.turn > 12 },
    { id: "colony", label: "Found a second colony", done: cols.filter((x) => x.colony.kind === "colony").length >= 2 },
    { id: "turn", label: "End your turn", done: S.turn >= 2 },
  ];
}
function renderSteps() {
  const el = $("steps");
  if (!S || !S.tutorial || !S.tutorial.on || guideOn()) { el.hidden = true; return; }   // the guide does this job while it runs
  const list = stepsList(), n = list.filter((x) => x.done).length;
  el.hidden = false;
  if (n === list.length) {
    el.innerHTML = `<div class="steps-head"><b>First steps: done</b><button class="x" data-steps-off title="Hide">×</button></div>
      <p class="small">You're off. Next: build a Factory and a Research lab at your capital, keep two or three frigates at home, and look for your neighbours under <b>Diplomacy</b>.</p>
      <button class="btn small" data-steps-off>Hide the checklist</button>`;
    return;
  }
  const next = list.find((x) => !x.done);
  el.innerHTML = `<div class="steps-head"><b>First steps</b><span class="small muted">${n} of ${list.length}</span><button class="x" data-steps-off title="Hide the checklist">×</button></div>
    <span class="meter"><span style="width:${(n / list.length) * 100}%;background:var(--good)"></span></span>
    <ol class="steps">${list.map((x) => `<li class="${x.done ? "done" : x === next ? "now" : ""}"><span>${x.done ? "✓" : ""}</span>${esc(x.label)}${x === next ? ` <button class="btn small" data-show="${x.id}">Show me</button>` : ""}</li>`).join("")}</ol>`;
}
function showMe(id) {
  const me = player(S), cap = S.systems[me.capital];
  if (id === "research") { tab = "research"; renderTabs(); renderPanel(); toast("Click a technology to research it. Deep sensors and Xenology are good first picks."); return; }
  if (id === "build") { select({ kind: "system", id: cap.id }); centerOn(cap.at); draw(); toast("Under Add to the queue, click a Scout, a Factory or a Colony ship."); return; }
  if (id === "scout") {
    const f = fleetsOf(S, me.id).find((x) => x.ships.some((y) => y.type === "scout"));
    if (!f) { select({ kind: "system", id: cap.id }); toast("Build a Scout at your capital first."); return; }
    select({ kind: "fleet", id: f.id }); centerOn(f.at); moveMode = true; renderPanel(); draw();
    toast("Your scout is selected. Click a dark hex far from home to send it there."); return;
  }
  if (id === "colony") {
    const f = fleetsOf(S, me.id).find((x) => x.ships.some((y) => y.type === "colony"));
    if (!f) { select({ kind: "system", id: cap.id }); toast("Build a Colony ship at your capital (Add to the queue)."); return; }
    const here = S.sysAt[f.at] && S.systems[S.sysAt[f.at]];
    if (here && canSettle(S, me.id, here, "colony")) { select({ kind: "fleet", id: f.id }); toast(`Your colony ship is at ${here.name}: press Found a colony.`); return; }
    const best = Object.values(S.systems).filter((x) => me.explored[x.at] && canSettle(S, me.id, x, "colony"))
      .sort((a, b) => (WORLDS[b.world].pop + b.size * 2) / (1 + distance(f.at, b.at) / 3) - (WORLDS[a.world].pop + a.size * 2) / (1 + distance(f.at, a.at) / 3))[0];
    select({ kind: "fleet", id: f.id });
    if (best) { setDestination(S, f.id, best.at); centerOn(best.at); save(); renderPanel(); draw(); toast(`Your colony ship is on its way to ${best.name}, a good world nearby. When it arrives, select it and press Found a colony.`); }
    else { centerOn(f.at); moveMode = true; renderPanel(); draw(); toast("No good world seen yet: explore, or click a world to send the colony ship there."); }
    return;
  }
  if (id === "turn") { const b = $("end-turn"); b.classList.add("pulse"); setTimeout(() => b.classList.remove("pulse"), 2400); toast("Press End turn (or Enter) when your orders are given."); }
}

// ---------- the guide: a first game, step by step ----------
// A card that walks a new player through the first turns. Each step says what to do and why, puts a gold ring on what
// to use, and moves on by itself once it's done ("read" steps wait for Got it). Skippable; the menu starts it again.
const GUIDE = [
  { id: "welcome", read: true, title: "Welcome to the Fracture Lines", text: "You lead one world, a scout, a frigate and a colony ship. Rivals are out there in the dark, building the same way. This guide walks you through your first turns; it moves on by itself as you do each thing. Tap Got it on the ones that only explain." },
  { id: "bar", read: true, target: ".bar", title: "Your empire at a glance", text: "Across the top: Credits (income less upkeep), Industry (what your worlds build with), Science (research) and Exotics (for heavy ships and great works), and the turn." },
  { id: "research", target: '[data-tab="research"]', tab: "research", show: "research", title: "Choose what to research", text: "Open the Research tab and pick a technology. Deep sensors or Xenology (harsher worlds to settle) are good first picks. You can't end a turn with nothing to research.", done: () => !!player(S).research.current || player(S).research.done.length > 0 },
  { id: "build", target: "#panel", show: "build", title: "Build something at your capital", text: "Your capital is selected: under Add to the queue, pick a Scout, a Factory or a Colony ship. Industry fills the queue a little every turn; credits can rush the front of it.", done: () => coloniesOf(S, player(S).id).some((x) => x.colony.queue.length) || player(S).stats.built > 0 },
  { id: "scout", target: "#map", show: "scout", title: "Send your scout into the dark", text: "Select your scout, then click a dark hex far from home (or press Move, then the hex). Dashed lines are corridors: one move takes a ship all the way along one.", done: () => !!(S.tutorial && S.tutorial.scouted) || S.turn > 12 },
  { id: "colony", target: "#map", show: "colony", title: "Found a second colony", text: "Send the colony ship to a good world nearby (Show me picks one), and when it arrives, select it and press Found a colony. More worlds mean more of everything.", done: () => coloniesOf(S, player(S).id).filter((x) => x.colony.kind === "colony").length >= 2 || fleetsOf(S, player(S).id).some((f) => f.dest && f.ships.some((x) => x.type === "colony")) },
  { id: "end", target: "#end-turn", title: "End the turn", text: "Press End turn (or Enter). Everyone moves at once; then worlds grow, build and research, and a report tells you what happened.", done: () => S.turn >= 2 },
  { id: "objectives", target: '[data-tab="objectives"]', tab: "objectives", title: "Three ways to win", text: "The Objectives tab: conquest (the last power standing), the Corridor Engine (research it, then build it at your capital), or the best score at turn 200. It shows how close everyone is.", done: () => S.tutorial.seen && S.tutorial.seen.objectives },
  { id: "mission", target: '[data-tab="mission"]', tab: "mission", title: "Directives and campaigns", text: "Your people send directives (the Mission tab): each pays credits, and each is a race against a rival. From turn 8, campaigns: three in a row, each against your nearest rival. Your research arm sends field tests that leave a prototype upgrade.", done: () => S.tutorial.seen && S.tutorial.seen.mission },
  { id: "empire", target: '[data-tab="empire"]', tab: "empire", title: "Focus", text: "The Empire tab: share three Focus points between industry, science, credits and defense (2 at most to one). Change it whenever you like. Your prototypes are listed here too.", done: () => S.tutorial.seen && S.tutorial.seen.empire },
  { id: "fleets", read: true, title: "Fleets: stance, supply and fuel", text: "Select a fleet to set its battle stance (aggressive, balanced, defensive). Your colonies give supply within 3 hexes, and so does an outpost with a fuel depot (claim it with one, or build it later for credits). Beyond supply a fleet burns a turn of fuel each turn it moves (its panel shows the tank); run dry and it crawls a hex a turn, and its warships wear down. Back in supply it refuels from your fuel reserve (top bar): your colonies make a little, fuel depots and stations make most of it and raise how much you can store. Fleets moving in supply, refuelling, filling tankers and burning hard (a fleet's button: a hex a turn faster) all draw on it; short of fuel, your fleets move slower. More depots, more fleets kept moving. A fuel tanker extends your lines: travelling with a fleet it tops up the tank; parked, it keeps your fleets within 2 hexes in supply. Enemy warships in a supply point's system cut it, so defend your tankers and depots. In a battle a fleet is engaged and can't just leave: press Withdraw to pull it out after the first exchange. Detach and send sends part of a fleet somewhere else." },
  { id: "trade", read: true, title: "Trade and sieges", text: "Your colonies trade with each other and with treaty partners' worlds within 4 hexes, for credits (an Exchange doubles it; the Empire tab's market buys and sells exotics). Warships in an enemy's orbit besiege it: half its industry and credits, no trade, no growth, it starves, its garrison weakens, and an ordinary colony starved low enough surrenders. Your own worlds can be besieged too: break the siege with a fleet." },
  { id: "done", read: true, title: "The galaxy is yours", text: "That's the turn: research, build, move, end the turn. Next: a Factory and a Research lab at your capital, two or three frigates at home, and meet your neighbours (Diplomacy). Menu → Restart the guide brings this back any time." },
];
const guideOn = () => S && S.tutorial && S.tutorial.guide && !S.tutorial.guideDone;
function guideStep() {
  const T = S.tutorial; T.ack = T.ack || {}; T.done = T.done || {};
  // A step once done stays done (a colony ship that arrives no longer has a course, but it was sent).
  for (let i = 0; i < GUIDE.length; i++) { const g = GUIDE[i]; if (!g.read && !T.done[g.id] && g.done()) T.done[g.id] = true; if (g.read ? !T.ack[g.id] : !T.done[g.id]) return [g, i]; }
  return [null, GUIDE.length];
}
function renderCoach() {
  const el = $("coach"); document.querySelectorAll(".coach-target").forEach((x) => x.classList.remove("coach-target"));
  if (!guideOn()) { el.hidden = true; return; }
  const [g, i] = guideStep();
  if (!g) { S.tutorial.guideDone = true; el.hidden = true; save(); return; }
  if (S.tutorial.minFor && S.tutorial.minFor !== g.id) { S.tutorial.min = false; S.tutorial.minFor = null; }   // a new step opens the card again
  el.hidden = false; el.classList.toggle("min", !!S.tutorial.min);
  el.innerHTML = `<div class="coach-step">Your first game · step ${i + 1} of ${GUIDE.length}</div><h4>${esc(g.title)}</h4><p>${esc(g.text)}</p>
    <div class="btn-row">${g.read ? `<button class="btn small primary" data-coach="ack">Got it</button>` : g.target ? `<button class="btn small primary" data-coach="show">Show me</button>` : ""}<button class="btn small" data-coach="min">${S.tutorial.min ? "Open" : "Hide for now"}</button><button class="coach-skip" data-coach="skip">End the guide</button></div>`;
  if (g.target) document.querySelectorAll(g.target).forEach((x) => x.classList.add("coach-target"));
}
const seeTab = (t) => { if (S && S.tutorial) { (S.tutorial.seen = S.tutorial.seen || {})[t] = true; save(); } };
function coachClick(e) {
  const b = e.target.closest("[data-coach]"); if (!b || !S) return;
  const [g] = guideStep(), a = b.dataset.coach, T = S.tutorial;
  if (a === "ack" && g) T.ack[g.id] = true;
  else if (a === "skip") { T.guideDone = true; toast("Guide ended. Menu → Restart the guide brings it back."); }
  else if (a === "min") T.min = !T.min;
  else if (a === "show" && g) {
    if (g.show && g.id !== "research") showMe(g.show);
    if (g.tab) { tab = g.tab; seeTab(tab); renderTabs(); renderPanel(); }
    if (g.id === "research") toast("Click a technology to research it. Deep sensors and Xenology are good first picks.");
    if (g.id === "end") showMe("turn");
    const t = g.target && document.querySelector(g.target); if (t) t.scrollIntoView({ behavior: "smooth", block: "center" });
    // On a phone the card would cover the map: fold it down while the map step is done.
    if (g.target === "#map" && matchMedia("(max-width: 820px)").matches) { T.min = true; T.minFor = g.id; window.scrollTo({ top: 0, behavior: "smooth" }); }
  }
  save(); renderAll();
}
function startGuide() { S.tutorial = { ...(S.tutorial || {}), on: true, guide: true, guideDone: false, ack: {}, seen: {}, done: {}, min: false }; save(); renderAll(); }

function showHelp(back) {
  modal(`<h1>How to play</h1>
    <ul class="help">
      <li><b>Each turn</b>, give orders, then press <b>End turn</b> (or Enter). Everyone moves at once.</li>
      <li><b>Worlds</b> grow population, which makes <b>industry</b> (to build), <b>science</b> (to research) and <b>credits</b> (to pay upkeep). Pick what each world builds in its queue; rush the first item with credits. A world finishes one item a turn: industry left over goes into the next, which finishes the turn after.</li>
      <li><b>Signature technologies.</b> Each people has one technology only it can research (the Research tab lists all eight). Researching yours unlocks its hub building, which gives 2 science. Capture a world with a rival's hub and you learn their technology; lose yours and they learn it.</li>
      <li><b>Scouts can explore on their own:</b> on a scout's panel, press <b>Explore on its own</b>. Each time it arrives it picks the nearest space you haven't charted (or an anomaly you know of, to survey it), steers clear of enemy warships, and comes home to refuel when its tank runs low. It stops when there's nothing left in reach, or when you give it an order yourself.</li>
      <li><b>Offers</b> from other powers (peace, trade, patrol pacts) pop up at the end of the turn: accept, decline, or decide later on the Diplomacy tab.</li>
      <li><b>Space travel.</b> Each ship has a speed: the moves it gets each turn (a scout 4, frigates and cruisers 3, colony ships and dreadnoughts 2; Fold drives add 1). A fleet moves at its slowest ship's speed. Right-click where it should go; the route and the turns it takes show on the map.
        <ul>
          <li><b>The galaxy</b> is made of star clusters with open voids between them. Inside a cluster, corridors are short; long corridors cross the voids. A void is beyond anyone's supply: hold one with a deep-space station (an outpost ship and Orbital shipyards).</li>
          <li><b>Open space:</b> a move a hex. You can fly anywhere this way, just slowly.</li>
          <li><b>Corridors</b> (the dashed lines) are the fast way: folds in space between two systems. A jump along one costs 1 move however long it is, so a corridor can cross half the map in a single move. <b>Corridor theory</b> makes corridor jumps cost almost nothing (a quarter of a move), and the holder of the Corridor Engine travels them free. The route-finder uses corridors by itself whenever they're faster.</li>
          <li><b>Nebulae</b> (purple): 2 moves a hex, and ships inside are hidden from anyone not in the same nebula.</li>
          <li><b>Rifts</b> (red, jagged): tears in space that nothing of ours can cross; routes go round them. The Wardens' machines come out of the rifts late in the game, so worlds near them are on the front line.</li>
          <li><b>Sealed sectors</b> (a teal tint): new space that only Rift drives can enter, until someone lights a Rift beacon beside it.</li>
          <li><b>Corridors can change:</b> a rare collapse (red, dashed, with warning) cuts one, and a scout can chart a new one. The Gate Shard relic opens a new corridor; the Corridor Engine's gate jumps a fleet to any of its holder's worlds.</li>
          <li><b>Fuel and supply:</b> within ${SUPPLY.range} hexes of your colonies, depots and stations, fleets are in supply. Beyond it, each turn a fleet moves uses a turn of its own fuel; out of fuel it crawls a hex a turn. Moving in supply draws on your fuel reserve. A fleet that <b>burns hard</b> moves a hex a turn farther, for more fuel.</li>
          <li><b>Stopping:</b> a fleet stops in a hex where armed enemies at war wait for it. Once engaged in a battle it can't just leave: it has to withdraw.</li>
        </ul></li>
      <li><b>Colony ships</b> settle worlds you can live on; <b>outpost ships</b> claim any system, for its exotics ◆ and territory. Xenology and Habitat domes open harsher worlds.</li>
      <li><b>Exotics</b> ◆ come from deposits. Cruisers, dreadnoughts and the Corridor Engine need them.</li>
      <li><b>Battles</b> happen when fleets of factions at war share a hex. Each armed ship rolls 3d6 under its skill to hit (3–4 always hits, 17–18 always misses), three exchanges a turn. Worlds with guns fire back: they fire first in each exchange and finish off the most damaged ship. Knocking a world's guns out counts toward winning the battle, and they can't be repaired while you hold the orbit.</li>
      <li><b>Ship counters:</b> every warship is built to beat one kind of ship, and aims for it first with +${COUNTER.bonus} to hit. <b>Frigates</b> beat scouts, torpedo boats and stealth corvettes; <b>cruisers</b> beat frigates; <b>dreadnoughts</b> beat cruisers and orbital guns; <b>torpedo boats</b> (Heavy hulls) beat dreadnoughts and the biggest hulls, with double damage; <b>stealth corvettes</b> prey on unarmed ships. A mixed fleet covers its weaknesses. Hover a ship in a build queue to see what it beats and what beats it.</li>
      <li><b>Cloaking:</b> with Phase cloaks you can build <b>stealth corvettes</b>. A fleet of nothing but corvettes is invisible to other powers except within their detection range: ${DETECT.world} hex from their worlds (more with stations, Deep sensors or Resonance arrays), ${DETECT.scout} from their scouts, and only the same hex for other ships. It slips past enemy fleets without stopping, and gets +${DETECT.ambush} to hit on its first shot. <b>Warden probes are cloaked too:</b> keep scouts out to see them coming. Your own cloaked fleets show faded on the map.</li>
      <li><b>Space mining:</b> asteroid fields (credits), gas clouds (fuel) and crystal drifts (exotics) lie in open space between the systems. Build a <b>mining ship</b> and park it on one: it mines every turn it isn't moving and no enemy warships are there (up to ${MINING.perField} of your ships a field; half as much again with a deep-space station of yours within ${MINING.stationRange} hexes). Fields run dry. Click one for what's left. A mining ship that isn't at work lists the nearest fields it can work on its panel: tap one to send it. New mining ships wait where they're built (not at your muster point), and the log names the nearest field. Pirates hunt mining ships, so guard them.</li>
      <li><b>Home territory</b> (the tinted hexes round your worlds): a fleet that starts its turn there moves ${HOME.speed} farther, and ships there mend ${HOME.mend} hull a turn. Fighting in an enemy's territory, out of your own supply, costs −${HOME.deep} to hit: bring a tanker, or build a depot. The Kel's colonies reach a hex farther once they're ${HOME.kelAge} turns old.</li>
      <li><b>Admirals' powers:</b> each admiral has one, used from the fleet's panel, then ready again some turns later: <b>Emergency jump</b> (2 farther this turn, even out of a battle), <b>Overcharge the guns</b> (+2 to hit this turn), <b>Damage-control drill</b> (every ship mends 2 at once) or <b>Run silent</b> (cloaked this turn).</li>
      <li><b>Key sites</b> (a gold dashed ring on the map): an <b>Ancient shipyard</b> (ships 10% cheaper), a <b>Listening post</b> (see everything within 5 hexes, cloaked ships too) or an <b>Old waystation</b> (a fuel depot and 3 fuel a turn). Whoever holds the system has it, and so do their allies. The Empire tab lists the ones you know.</li>
      <li><b>The assault on the Heart:</b> when the Heart of the Wardens breaks, a prize of ${CRISIS.assault.credits} credits, ${CRISIS.assault.research} research and ${CRISIS.assault.exotics} exotics is shared by every power that damaged it (or the Nodes shielding it), by its share of the damage. The Wardens card shows the shares so far.</li>
      <li><b>Engaged:</b> a fleet sharing a hex with enemy warships (or an enemy world's guns) is engaged. It can't simply sail away. Press <b>Withdraw</b>: it fights the next battle's first exchange defensively, then pulls back toward your nearest world.</li>
      <li><b>Repairs:</b> a fleet with damaged ships shows where best to mend them (a drydock repairs everything at once, a station ${YARDS.station} hull a turn, any other world of yours 1) and how long it takes. <b>Send for repairs</b> splits off the damaged ships and sends them, withdrawing them from a battle first. <b>Repair, then rejoin this fleet</b> brings them back once they're whole.</li>
      <li><b>Detach and send:</b> on a fleet's panel, choose how many of each ship to take, then click where to send them (a world, or an enemy fleet). The soundest ships go and the admiral stays. In a battle you can detach some ships and withdraw just those. <b>Split off by type</b> does the same for one type at a time, most damaged first.</li>
      <li><b>Advances:</b> once a technology is done, the Research tab offers advances built on it: take them again and again, a level at a time.</li>
      <li><b>Anomalies</b> (✦): send a scout to end its turn at one for research. A Deep-space observatory studies nearby ones by itself.</li>
      <li><b>Relics</b> (♦): eleven artifacts of the old empires, hidden in ruins and anomalies. End a fleet's turn at one to recover it; take a world to take its relics. The Founders' Star Chart opens the Outer Reach beyond the rim. See them on the Empire tab.</li>
      <li><b>Refits:</b> research that improves ships goes into new ones; ships already in service get it at a Drydock (a Shipyard fits the early systems: sensors, drives, shields). A fleet's panel says when its ships need a refit.</li>
      <li><b>Pirate ransom and tribute:</b> pay and that haven's raiders leave your worlds alone for 20 turns. <b>Patrol pacts</b> (Diplomacy): partners guard each other's worlds from raiders and share pirate bounties.</li>
      <li><b>Traders:</b> merchant convoys run between Exchanges and pay both ends; keep warships beside them where pirates roam. At war, a fleet can <b>raid an enemy fuel depot</b> to fill its tanks and cut the depot's supply.</li>
      <li><b>Watchers' signals:</b> when a Watcher surfaces, its signal tells you which rift it's by (outlined in amber on the map, marked SIGNAL), but not where along it. Press <b>Send a scout</b> on the Signs bar (or the link in Objectives) and your nearest scout heads for that rift; once a ship or world of yours sees the Watcher, it stays on your map.</li>
      <li><b>The Wardens:</b> long before they wake, Watchers surface by the rifts: destroy them while they sleep. Probes come out of the rifts too: small, quick and unarmed, they scan your worlds from a hex away (beyond your guns), then go home with what they saw. Every probe that gets home makes the Wardens wake stronger, and the worlds they scanned are attacked first. Only warships can catch them. Along the way you choose how to meet them, and one of them will speak. What you learn of them (the probes, the signal, scanned worlds, where the Heart will rise, how the machines think) can be shared with the other powers for their regard: on each power's Diplomacy card, or all at once from the bar's Share what you know. Awake, every world they burn becomes a Node; the Heart's own Nodes shield it, and any Node left when the Heart falls grows a new one. Burn them all out. While they are about, a red bar over the map shows what they are attacking. To rally the others, <b>call a coalition</b> from that bar (or the Wardens card on the Objectives tab): pick the Heart or a Node, and every power that likes you sends its fleets to hold it with you (the lukewarm for credits). When they attack one of your worlds, a Call to arms offers a coalition against that wave on the spot, and friendly powers under attack ask you for help.</li>
      <li><b>Pirates and creatures:</b> pirate havens send raiders to blockade and rob worlds with no guns or warships; crystal swarms hold rich systems; void leviathans feed on unguarded worlds. Destroy them for a bounty of credits and research.</li>
      <li><b>New sectors:</b> from turn ${SECTORS.first} the map grows: rings of new space open beyond the rim, and an open game keeps growing every ${SECTORS.every} turns. Each sector has a character: ${Object.values(SECTORS.kinds).map((k) => esc(k.name)).join(", ")}. Every power hears ${SECTORS.warn} turns ahead which one is coming. The Dead Zone and the Warden Graveyard open sealed: getting in takes the Rift drives technology, or a Rift beacon (${SECTORS.beacon.credits} credits, ${SECTORS.beacon.exotics} exotics) on a world within ${SECTORS.beacon.range} hexes, which opens it to everyone. The Objectives tab tracks them.</li>
      <li><b>Corridor collapses:</b> now and then a corridor fails, with ${COLLAPSE.warn} turns' warning (it turns red on the map). It's rare, and it's always one that matters. Ships then go the long way, until a scout rests ${COLLAPSE.surveyTurns} turns within ${COLLAPSE.surveyRange} hexes of either end and charts a new corridor (worth ${COLLAPSE.research} research).</li>
      <li><b>Fuel reserve:</b> the top bar's Fuel. Your colonies make a little and fuel depots and stations most, and each depot lets you store more. Fleets moving in supply, refuelling, filling tankers and burning hard spend it; run short and your fleets move slower and can't refuel. Burn hard (on a moving fleet's panel) for a hex a turn more. Fuel tankers still extend your reach: one travelling with a fleet tops its tank up beyond supply, and a parked one keeps your fleets nearby in supply. They fill up from the reserve.</li>
      <li><b>Something wrong?</b> Menu → <b>Download a bug report</b>. It saves a file with any errors the game recorded, your browser, the game's settings and your save, so the problem can be played back and fixed. If a turn ever fails, the game goes back to before you pressed End turn and offers the report.</li>
      <li><b>Music:</b> the ♪ button (top right) turns it on or off. Menu → Music has the volume, Next track, and Loop this track. The main theme plays at the start; after that the music follows the galaxy (exploring, war, the Wardens).</li>
      <li><b>Invading:</b> clear the orbit (warships and guns), then land troop transports whose troops match the defense.</li>
      <li><b>Diplomacy:</b> meet rivals by seeing them. Trade for credits; settling next to them makes them angry. A power's <b>regard</b> for you decides whether it trades, allies, or attacks you. Their memory shows why they feel as they do.</li>
      <li><b>Influence</b> (each power's card on the Diplomacy tab): send <b>gifts</b> of credits or exotics (gifts close together count for less); <b>make amends</b> for a grievance they remember; see whether they'd accept a proposal, and <b>sweeten</b> it with credits; <b>demand tribute</b> from a power whose fleet is far weaker than yours (they resent it); <b>denounce</b> a rival to them; or ask them to <b>join your war</b> (free if they like you, for credits if they're only lukewarm). The computer players do all of this too, with each other and with you: a weak neighbour may send you gifts, a rival may denounce you to others, and a far stronger one may demand tribute (both are options on the new-game form).</li>
      <li><b>Win</b> by conquest (the last people standing), by building the <b>Corridor Engine</b> (research it, then build it at your capital), or with the highest score at turn ${RULES.maxTurns}.</li>
      <li><b>Map:</b> drag to pan, scroll to zoom, click to select, right-click to move the selected fleet. <b>M</b> toggles move, <b>Esc</b> cancels.</li>
    </ul><div class="btn-row"><button class="btn primary" id="help-back">Back</button></div>`);
  $("help-back").onclick = back;
}
/** This game's galaxy: its seed and the settings that, with it, rebuild the same map. */
function galaxyInfo() {
  const size = { small: "Small", medium: "Medium", large: "Large", vast: "Vast" }[S.size] || S.size, rivals = S.factions.length - 1;
  const diff = difficultyLabel(S);
  return { seed: String(S.seed), text: `Seed ${S.seed} · ${size} galaxy · ${rivals} rival${rivals === 1 ? "" : "s"} · ${diff}`,
    preset: { seed: String(S.seed), size: S.size, rivals, difficulty: S.difficulty, player: player(S).id, mode: S.mode || "standard", crisisOff: !!S.crisisOff, sectorsOff: !!S.sectorsOff, collapsesOff: !!S.collapsesOff, wilds: wildsLevel(S), ai: S.aiOpts || null } };
}
function galaxyBox() {
  const g = galaxyInfo();
  return `<div class="seedbox"><h3>This galaxy</h3><p><b class="seed" id="seed-text">${esc(g.seed)}</b></p><p class="small muted">${esc(g.text)}. The same seed and settings build the same map.</p>
    <div class="btn-row"><button class="btn small" id="seed-copy">Copy the seed</button><button class="btn small" id="seed-replay">Replay this galaxy</button></div></div>`;
}
function bindGalaxyBox() {
  const g = galaxyInfo();
  $("seed-copy").onclick = () => {
    const text = `Fracture Lines: Dominion — ${g.text}`, p = navigator.clipboard && navigator.clipboard.writeText(text);
    const fail = () => { const r = document.createRange(); r.selectNodeContents($("seed-text")); const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); toast("Copying is blocked here: the seed is selected, copy it yourself."); };
    if (p) p.then(() => toast("Seed copied, with its settings."), fail); else fail();
  };
  $("seed-replay").onclick = () => showNewGame(true, g.preset);
}
/** The bug report: what's been recorded, a note to add, and the download. */
function showBugReport() {
  const L = errLog.list.slice(-8).reverse();
  modal(`<h1>Bug report</h1><p>A bug report is a file with any errors the game recorded, your browser, the game's settings, its recent log and your save, so the problem can be played back exactly. Download it and send it in.</p>
    ${L.length ? `<p class="small"><b>Errors recorded (${errLog.list.length}):</b></p><ul class="small mem">${L.map((x) => `<li class="bad">${esc(x.time.slice(0, 16).replace("T", " "))}${x.turn ? `, turn ${x.turn}` : ""}: ${esc(x.where)}: ${esc(x.message)}</li>`).join("")}</ul>` : `<p class="small muted">No errors recorded. If something looks wrong anyway, describe it below.</p>`}
    <label class="small">What happened? <textarea id="bug-note" rows="3" style="width:100%;margin-top:4px" placeholder="What you did, and what you expected"></textarea></label>
    <div class="btn-row"><button class="btn primary" id="bug-dl">Download the bug report</button>${errLog.list.length ? `<button class="btn" id="bug-clear">Clear the error log</button>` : ""}<button class="btn" id="bug-back">Back</button></div>`);
  $("bug-dl").onclick = () => downloadBugReport($("bug-note").value.trim());
  if ($("bug-clear")) $("bug-clear").onclick = () => { errLog.list = []; try { localStorage.removeItem(ERR_KEY); } catch {} showBugReport(); };
  $("bug-back").onclick = showMenu;
}
function showMenu() {
  modal(`<h1>Menu</h1>${musicMenuHTML()}<div class="btn-row col">
    <button class="btn" id="m-resume">Back to the game</button>
    <button class="btn" id="m-help">How to play</button>
    <button class="btn" id="m-intro">Watch the intro</button>
    <button class="btn" id="m-guide">The starter guide</button>
    <button class="btn" id="m-guide-go">${guideOn() ? "Restart" : "Start"} the guide</button>
    <button class="btn" id="m-steps">${S && S.tutorial && S.tutorial.on ? "Hide" : "Show"} the First steps checklist</button>
    <a class="btn" href="strategy.html" target="_blank" rel="noopener" style="text-align:center;text-decoration:none">Strategy guide: how to win</a>
    <a class="btn" href="peoples.html" target="_blank" rel="noopener" style="text-align:center;text-decoration:none">The peoples: who they are</a>
    <a class="btn" href="tokens.html" target="_blank" rel="noopener" style="text-align:center;text-decoration:none">Printable ship tokens</a>
    <button class="btn" id="m-bug">Download a bug report${errLog.list.length ? ` (${errLog.list.length} error${errLog.list.length === 1 ? "" : "s"} recorded)` : ""}</button>
    <button class="btn" id="m-export">Save code (copy)</button>
    <button class="btn" id="m-load">Load a saved game</button>
    ${S && !S.winner ? `<label class="small" style="display:block;margin:4px 0">Pirates and creatures <select id="m-wilds">${Object.entries(WILD_LEVELS).map(([k, v]) => `<option value="${k}" ${k === wildsLevel(S) ? "selected" : ""}>${v.name}</option>`).join("")}</select></label><p class="small muted" id="m-wilds-text" style="margin-top:-2px">${esc(WILD_LEVELS[wildsLevel(S)].text)}</p>` : ""}
    ${S && S.mode === "open" && !S.winner ? `<button class="btn" id="m-retire">Retire: end the game here</button>` : ""}
    <button class="btn danger" id="m-new">New game</button></div>
    <p class="small muted">Your game saves itself in this browser after every action. Version: ${esc(VERSION)}</p>${galaxyBox()}<p class="small muted" style="margin-top:10px">Game version: ${esc(VERSION)}</p>`);
  if ($("m-wilds")) $("m-wilds").onchange = () => { const v = $("m-wilds").value; setWildsLevel(S, v); save(); $("m-wilds-text").textContent = WILD_LEVELS[v].text; renderAll(); toast(`Pirates and creatures: ${WILD_LEVELS[v].name}.`); };
  if ($("m-retire")) $("m-retire").onclick = () => {
    modal(`<h1>End the game here?</h1><p>Retiring ends this game now, on your own terms: no more turns. (You can take it back from the result screen.)</p><div class="btn-row"><button class="btn" id="rt-yes">Retire: end the game</button><button class="btn primary" id="rt-no">Keep playing</button></div>`);
    $("rt-yes").onclick = () => { retire(S); save(); closeModal(); renderAll(); showEnd(); };
    $("rt-no").onclick = closeModal;
  };
  bindGalaxyBox();
  $("m-resume").onclick = closeModal;
  bindMusicMenu();
  $("m-help").onclick = () => showHelp(showMenu);
  $("m-intro").onclick = () => { closeModal(); playIntro(); };
  $("m-bug").onclick = () => showBugReport();
  $("m-guide").onclick = () => showStarter(true);
  $("m-guide-go").onclick = () => { closeModal(); startGuide(); };
  $("m-steps").onclick = () => { S.tutorial = S.tutorial || {}; S.tutorial.on = !S.tutorial.on; save(); closeModal(); renderSteps(); };
  $("m-new").onclick = () => showNewGame(!!S);
  $("m-load").onclick = () => showLoad(showMenu);
  $("m-export").onclick = () => {
    const code = btoa(unescape(encodeURIComponent(JSON.stringify(S))));
    modal(`<h1>Save code</h1><p class="small">Keep this text somewhere safe; paste it into <b>Load a saved game</b> to come back to this turn.</p><textarea id="save-code" rows="8" readonly>${esc(code)}</textarea><div class="btn-row"><button class="btn primary" id="sc-copy">Copy</button><button class="btn" id="sc-back">Back</button></div>`);
    $("sc-back").onclick = showMenu;
    $("sc-copy").onclick = () => { const p = navigator.clipboard && navigator.clipboard.writeText(code); const fail = () => { $("save-code").select(); toast("Copying is blocked here: the code is selected, copy it yourself."); }; if (p) p.then(() => toast("Copied."), fail); else fail(); };
  };
}
function showLoad(back) {
  modal(`<h1>Load a saved game</h1><p class="small">Paste a save code.</p><textarea id="load-code" rows="8"></textarea><div class="btn-row"><button class="btn primary" id="ld-go">Load</button><button class="btn" id="ld-back">Back</button></div>`);
  $("ld-back").onclick = back;
  $("ld-go").onclick = () => {
    try { const st = JSON.parse(decodeURIComponent(escape(atob($("load-code").value.trim())))); if (!st.factions || !st.systems) throw 0; startGame(st); save(); toast("Loaded."); }
    catch { toast("That isn't a save code.", true); }
  };
}
function showEnd() {
  const me = player(S), won = S.winner === me.id, W = S.winner && S.winner !== "none" ? faction(S, S.winner) : null;
  const why = { conquest: "by conquest", engine: "by finishing the Corridor Engine", score: `with the highest score at turn ${RULES.maxTurns}`, fallen: "", retired: `on your own terms, at turn ${S.turn}` }[S.winReason] || "";
  modal(`<h1>${won ? "Victory" : "Defeat"}</h1><p class="lede">${won ? `You win ${why}.` : W ? `${esc(W.name)} wins ${why}.` : "Your people have fallen."}</p>
    <table class="tbl"><tr><th>Faction</th><th>Worlds</th><th>Score</th></tr>${S.factions.map((F) => `<tr><td><span class="dot" style="background:${F.color}"></span>${esc(F.name)}${F.alive ? "" : " †"}</td><td>${coloniesOf(S, F.id).length}</td><td>${score(S, F.id)}</td></tr>`).join("")}</table>
    ${pastVictories().length ? `<p class="gold">🏆 Earlier in this game you ${esc(pastVictories().join(", and "))}, and played on.</p>` : ""}
    ${won && S.winReason !== "retired" ? `<p class="small">Keep ruling and the game goes on in open rule, with no end but the one you choose. The directives and campaigns go on too.</p>` : ""}
    ${S.winReason === "retired" ? `<p class="small">Retired by mistake? Go back to the game and it carries on as it was.</p>` : ""}
    <div class="btn-row">${S.winReason === "retired" ? `<button class="btn primary" id="end-back">Back to the game</button>` : ""}${won && S.winReason !== "retired" ? `<button class="btn primary" id="end-keep">Keep ruling</button>` : ""}<button class="btn ${won || S.winReason === "retired" ? "" : "primary"}" id="end-new">New game</button><button class="btn" id="end-look">Look at the map</button></div>${galaxyBox()}`);
  bindGalaxyBox();
  if ($("end-keep")) $("end-keep").onclick = () => { keepRuling(S); save(); closeModal(); renderAll(); };
  if ($("end-back")) $("end-back").onclick = () => { unretire(S); save(); closeModal(); renderAll(); toast("Back to the game: it goes on from where you left it."); };
  $("end-new").onclick = () => showNewGame(false);
  $("end-look").onclick = closeModal;
}
let toastTimer = null;
function toast(msg, bad) { const t = $("toast"); t.textContent = msg; t.className = "toast show" + (bad ? " bad" : ""); clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.className = "toast"), 4200); }

if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", boot); else boot();
