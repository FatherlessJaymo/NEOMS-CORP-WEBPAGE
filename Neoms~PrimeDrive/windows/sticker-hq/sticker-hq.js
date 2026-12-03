/* ============================================================
   STICKER HQ — Pokemon sprite picker
============================================================ */
var STICKER_KEY = "neoms_sticker_board_v3";
var DEX_KEY = "neoms_pokedex_v1";
var DEX_URL = "https://pokeapi.co/api/v2/pokemon-species?limit=2000";
var DEX_FALLBACK_COUNT = 1025; /* used if PokeAPI can't be reached (numbers only) */
var ANIM_DIR = "https://assets.pokestats.gg/pokeapi/v1/pokemon/versions/generation-v/black-white/animated/";
var STATIC_DIR = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/";
var GRID_MAX = 150; /* sprites shown at once — search to narrow down */
var POKE_STICKER_W = 96;
var GENS = [ /* last national dex # of each gen */
  { n: "I",    region: "KANTO",  last: 151 },
  { n: "II",   region: "JOHTO",  last: 251 },
  { n: "III",  region: "HOENN",  last: 386 },
  { n: "IV",   region: "SINNOH", last: 493 },
  { n: "V",    region: "UNOVA",  last: 649 },
  { n: "VI",   region: "KALOS",  last: 721 },
  { n: "VII",  region: "ALOLA",  last: 809 },
  { n: "VIII", region: "GALAR",  last: 905 },
  { n: "IX",   region: "PALDEA", last: 1025 }
];
var board = null;
var pokedex = null;
var readyTray;
var randomSpawns = false;
var enemyTimer;
var MAX_RANDOM_ENEMIES = 4;
var RANDOM_ENEMY_LIFETIME = 45000;
var SPRITE_ENEMY_CHANCE = 0.35; /* share of random spawns that are animated enemies (Goon, Sentinel...) instead of Pokémon */
var ENEMY_SPAWN_KEY = "neoms_enemy_spawns_v1";
var randomEnemyDeck = [];
var lastRandomEnemy;

function initStickerTray() {
  var tray = document.getElementById("Sticker-Tray");
  if (!tray || readyTray === tray) return;
  readyTray = tray;
  board = document.getElementById("Sticker-Board");
  var clearBtn = document.getElementById("sticker-clear-btn");
  var search   = document.getElementById("Poke-Search");
  var shiny    = document.getElementById("Poke-Shiny");
  var back     = document.getElementById("Poke-Back");
  var gen      = document.getElementById("Poke-Gen");
  var auto = document.getElementById("Enemy-Auto");
  auto.checked = randomSpawns;
  auto.addEventListener("change", function () {
    randomSpawns = auto.checked;
    try { localStorage.setItem(ENEMY_SPAWN_KEY, String(randomSpawns)); } catch (e) {}
    scheduleEnemy();
  });
  document.getElementById("Enemy-Spawn").addEventListener("click", function () {
    spawnRandomEnemy(false);
  });
  tray.closest(".poke-wrap").querySelectorAll(".enemy-spawn-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var type = ENEMY_TYPES.find(function (t) { return t.key === btn.dataset.enemy; });
      if (type) type.spawn(null, false);
    });
  });

  if (clearBtn) clearBtn.addEventListener("click", function () {
    board.querySelectorAll(".Sticker").forEach(function (s) { s.remove(); });
    saveBoard(); updateStickerCount();
  });
  if (search) search.addEventListener("input", renderPokeGrid);
  if (shiny) shiny.addEventListener("change", renderPokeGrid);
  if (back) back.addEventListener("change", renderPokeGrid);
  if (gen) gen.addEventListener("change", function () {
    renderPokeGrid();
    document.getElementById("Sticker-Tray").scrollTop = 0;
  });

  renderPokeGrid();
  loadPokedex(renderPokeGrid);
  updateStickerCount();
}

function loadPokedex(done) {
  if (pokedex) return done();
  try {
    var cached = JSON.parse(localStorage.getItem(DEX_KEY) || "null");
    if (cached && cached.length) { pokedex = cached; return done(); }
  } catch (e) {}

  fetch(DEX_URL)
    .then(function (r) { return r.json(); })
    .then(function (j) {
      pokedex = j.results.map(function (s) {
        return { id: parseInt(s.url.split("/").slice(-2)[0], 10), name: s.name };
      }).sort(function (a, b) { return a.id - b.id; });
      try { localStorage.setItem(DEX_KEY, JSON.stringify(pokedex)); } catch (e) {}
      done();
    })
    .catch(function () {
      pokedex = [];
      for (var i = 1; i <= DEX_FALLBACK_COUNT; i++) pokedex.push({ id: i, name: "" });
      done();
    });
}

function spriteChain(id, isShiny, isBack) {
  var sub = (isBack ? "back/" : "") + (isShiny ? "shiny/" : "");
  var sprites = id <= GENS[4].last ? [ANIM_DIR + sub + id + ".gif"] : [];
  sprites.push(STATIC_DIR + sub + id + ".png");
  if (isBack) sprites.push(STATIC_DIR + (isShiny ? "shiny/" : "") + id + ".png");
  if (isShiny) sprites.push(STATIC_DIR + id + ".png");
  return sprites;
}

function renderPokeGrid() {
  var tray   = document.getElementById("Sticker-Tray");
  var status = document.getElementById("Poke-Status");
  if (!tray) return;
  var q       = (document.getElementById("Poke-Search").value || "").trim().toLowerCase().replace(/^#/, "");
  var isShiny = document.getElementById("Poke-Shiny").checked;
  var isBack  = document.getElementById("Poke-Back").checked;
  var genSel  = document.getElementById("Poke-Gen");
  var onlyGen = genSel ? parseInt(genSel.value, 10) : 0;

  var matches = (pokedex || []).filter(function (p) {
    if (onlyGen && genOf(p.id) !== onlyGen) return false;
    if (!q) return true;
    if (/^\d+$/.test(q)) return String(p.id).indexOf(q) === 0;
    return p.name.indexOf(q) !== -1;
  });

  var limit = onlyGen ? matches.length : GRID_MAX;
  var lastGen = 0;
  tray.innerHTML = "";
  matches.slice(0, limit).forEach(function (p) {
    var g = genOf(p.id);
    if (g !== lastGen) { tray.appendChild(genHeader(g)); lastGen = g; }
    tray.appendChild(pokeTile(p, isShiny, isBack));
  });

  if (status) {
    status.textContent = !pokedex ? "Loading Pokémon sprites…"
      : !matches.length ? "No enemies found."
      : matches.length > limit ? "Showing " + limit + " of " + matches.length + " Pokémon. Search or pick a generation."
      : "Click an enemy to spawn it.";
  }
}

function genOf(id) {
  for (var i = 0; i < GENS.length; i++) if (id <= GENS[i].last) return i + 1;
  return GENS.length + 1; /* newer than the table */
}

function genHeader(g) {
  var info = GENS[g - 1];
  var h = document.createElement("div");
  h.className = "poke-gen-head";
  h.textContent = info ? "GEN " + info.n + " · " + info.region : "NEW";
  return h;
}

function pokeTile(p, isShiny, isBack) {
  var label = p.name ? p.name.replace(/-/g, " ") : "#" + p.id;
  var div = document.createElement("button");
  div.type = "button";
  div.className = "tray-item poke-item";
  div.title = "#" + p.id + " " + label;

  var chain = spriteChain(p.id, isShiny, isBack);
  var step = 0;
  var img = document.createElement("img");
  img.alt = label; img.loading = "lazy"; img.draggable = false;
  img.onerror = function () { if (++step < chain.length) img.src = chain[step]; };
  img.src = chain[0];

  var num = document.createElement("span");
  num.className = "poke-num"; num.textContent = "#" + p.id;
  var lbl = document.createElement("span");
  lbl.className = "tray-label"; lbl.textContent = label;

  div.appendChild(num); div.appendChild(img); div.appendChild(lbl);
  div.addEventListener("click", function () {
    spawnEnemy({ name: label, id: p.id }, false, chain);
  });
  return div;
}

function spawnSticker(src, px, py, sizePx, name, temporary, fallback) {
  if (!board) board = document.getElementById("Sticker-Board");
  var el = document.createElement("div");
  el.className = "Sticker Enemy";
  if (temporary) el.dataset.temporary = "true";
  el.style.cssText = "position:absolute;cursor:grab;user-select:none;touch-action:none;display:inline-block;pointer-events:auto;";
  el.style.left = (window.innerWidth  * px) / 100 + "px";
  el.style.top  = (window.innerHeight * py) / 100 + "px";
  el.dataset.px = px; el.dataset.py = py;
  var w = sizePx || 100; el.dataset.w = w;
  var img = document.createElement("img");
  img.alt = name || "Enemy"; img.draggable = false;
  if (fallback) {
    el.enemyFallback = fallback;
    var next = 0;
    img.onerror = function () {
      if (next < fallback.length) img.src = fallback[next++];
    };
  }
  img.src = src;
  img.style.cssText = "width:" + w + "px;height:auto;display:block;border-radius:6px;pointer-events:none;user-select:none;filter:drop-shadow(0 4px 12px rgba(0,0,0,.6));";
  var del = document.createElement("button");
  del.textContent = "×"; del.title = "Remove";
  del.style.cssText = "position:absolute;top:-10px;right:-10px;width:22px;height:22px;background:crimson;color:#fff;border:none;border-radius:50%;font-size:14px;line-height:22px;text-align:center;cursor:pointer;display:none;z-index:2;padding:0;font-family:monospace;";
  el.addEventListener("mouseenter", function () { del.style.display = "block"; });
  el.addEventListener("mouseleave", function () { del.style.display = "none"; });
  del.addEventListener("click", function (e) { e.stopPropagation(); el.remove(); saveBoard(); updateStickerCount(); });
  el.appendChild(img); el.appendChild(del);
  el.addEventListener("pointerdown", function (e) {
    if (e.target === del) return; e.preventDefault();
    var sx = e.clientX, sy = e.clientY, ol = parseFloat(el.style.left) || 0, ot = parseFloat(el.style.top) || 0;
    var moved = false;
    el.style.zIndex = 9999;
    function mv(e) {
      if (Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 4) moved = true;
      var nl = Math.max(0, Math.min(window.innerWidth  - el.offsetWidth,  ol + (e.clientX - sx)));
      var nt = Math.max(0, Math.min(window.innerHeight - el.offsetHeight, ot + (e.clientY - sy)));
      el.style.left = nl + "px"; el.style.top = nt + "px";
      el.dataset.px = (nl / window.innerWidth)  * 100;
      el.dataset.py = (nt / window.innerHeight) * 100;
    }
    function up(ev) {
      el.style.zIndex = 9000; saveBoard();
      document.removeEventListener("pointermove", mv); document.removeEventListener("pointerup", up); document.removeEventListener("pointercancel", up);
      if (!moved && ev.pointerType !== "mouse") del.style.display = del.style.display === "block" ? "none" : "block";
    }
    document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up);
  });
  board.appendChild(el);
  if (!temporary) saveBoard();
  updateStickerCount();
  return el;
}

function spawnEnemy(enemy, temporary, sources) {
  var chain = sources || spriteChain(enemy.id, false, false);
  var fallback = chain.slice(1);
  var size = Math.min(POKE_STICKER_W, window.innerWidth * 0.24);
  var px = 8 + Math.random() * Math.max(0, 84 - 100 * size / board.clientWidth);
  var py = 12 + Math.random() * Math.max(0, 76 - 100 * size / board.clientHeight);
  var el = spawnSticker(chain[0], px, py, size, enemy.name, temporary, fallback);
  if (temporary) setTimeout(function () {
    el.remove();
    updateStickerCount();
  }, RANDOM_ENEMY_LIFETIME);
}

function pickRandomEnemy() {
  if (!randomEnemyDeck.length) {
    randomEnemyDeck = Array.from({ length: DEX_FALLBACK_COUNT }, function (_, i) { return i + 1; });
    for (var i = randomEnemyDeck.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      [randomEnemyDeck[i], randomEnemyDeck[j]] = [randomEnemyDeck[j], randomEnemyDeck[i]];
    }
    var end = randomEnemyDeck.length - 1;
    if (randomEnemyDeck[end] === lastRandomEnemy) {
      [randomEnemyDeck[0], randomEnemyDeck[end]] = [randomEnemyDeck[end], randomEnemyDeck[0]];
    }
  }
  var id = randomEnemyDeck.pop();
  lastRandomEnemy = id;
  var species = pokedex && pokedex.find(function (entry) { return entry.id === id; });
  return { id: id, name: species && species.name ? species.name.replace(/-/g, " ") : "Pokémon #" + id };
}

function spawnRandomEnemy(temporary) {
  if (temporary && board.querySelectorAll("[data-temporary]").length >= MAX_RANDOM_ENEMIES) return;
  var types = window.ENEMY_TYPES || [];
  if (types.length && Math.random() < SPRITE_ENEMY_CHANCE) {
    var type = types[Math.floor(Math.random() * types.length)];
    if (type.spawn(null, temporary)) return;
  }
  spawnEnemy(pickRandomEnemy(), temporary);
}

function scheduleEnemy(delay) {
  clearTimeout(enemyTimer);
  if (!randomSpawns) return;
  enemyTimer = setTimeout(function () {
    if (!document.hidden) spawnRandomEnemy(true);
    scheduleEnemy();
  }, delay || 7000 + Math.random() * 10000);
}

function updateStickerCount() {
  var c = document.getElementById("Sticker-Count");
  if (c && board) c.textContent = board.querySelectorAll(".Sticker").length;
}
function saveBoard() {
  var data = [];
  if (board) board.querySelectorAll(".Sticker").forEach(function (s) {
    if (s.dataset.temporary || s.onCharHit) return;
    var img = s.querySelector("img");
    data.push({ src: img ? img.src : "", name: img ? img.alt : "", fallback: s.enemyFallback, px: parseFloat(s.dataset.px) || 40, py: parseFloat(s.dataset.py) || 40, w: parseFloat(s.dataset.w) || 100 });
  });
  try { localStorage.setItem(STICKER_KEY, JSON.stringify(data)); } catch (e) {}
}
function loadBoard() {
  try {
    var saved = JSON.parse(localStorage.getItem(STICKER_KEY) || "[]");
    saved.forEach(function (s) {
      if (s.name === "Rift Slime" || s.name === "Scrap Wasp") return;
      var fallback = s.fallback && s.fallback.filter(function (src) { return !src.startsWith("data:image/png"); });
      var src = s.fallback && s.src.startsWith("data:image/png") ? fallback.shift() : s.src;
      if (src) spawnSticker(src, s.px, s.py, s.w || 100, s.name, false, fallback);
    });
    saveBoard();
  } catch (e) {}
}
function placeStickers() {
  if (!board) return;
  board.querySelectorAll(".Sticker").forEach(function (s) {
    var x = (window.innerWidth * (parseFloat(s.dataset.px) || 0)) / 100;
    var y = (window.innerHeight * (parseFloat(s.dataset.py) || 0)) / 100;
    s.style.left = Math.max(0, Math.min(window.innerWidth - s.offsetWidth, x)) + "px";
    s.style.top = Math.max(0, Math.min(window.innerHeight - s.offsetHeight, y)) + "px";
  });
}
window.addEventListener("resize", placeStickers);

document.addEventListener("DOMContentLoaded", function () {
  board = document.getElementById("Sticker-Board");
  if (!board) return;
  loadBoard();
  try { randomSpawns = localStorage.getItem(ENEMY_SPAWN_KEY) === "true"; } catch (e) {}
  scheduleEnemy(3500);
});
