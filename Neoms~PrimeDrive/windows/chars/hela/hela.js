/* ============================================================
   HELA — Goddess of Death desktop char (Marvel Cosmic Invasion sprites)
============================================================ */
(function () {
    if (typeof charsRegister === "function") charsRegister({
        name: "HELA",
        order: 4,
        choices: [
            {
                key: "hela.mode",
                label: "MODE",
                def: "auto",
                options: [
                    { value: "auto", label: "AUTO", hint: "Walks and warps around, sometimes attacks" },
                    { value: "calm", label: "CALM", hint: "Walks and warps, never attacks" },
                    { value: "hunt", label: "HUNT", hint: "Hunts enemies constantly" },
                    { value: "rest", label: "REST", hint: "Stands in place" }
                ]
            }
        ],
        toggles: [
            { key: "hela.show", label: "Show on desktop" },
            { key: "hela.walk", label: "Walk around" },
            { key: "hela.warp", label: "Warp as a crow" },
            { key: "hela.click", label: "Summon blades on click" },
            { key: "hela.hunt", label: "Attack enemies" },
            { key: "hela.slice", label: "Can defeat enemies with a slice" }
        ],
        specials: [
            { label: "NECROSWORDS", call: "helaAttack('blades')" },
            { label: "FENRIR", call: "helaAttack('fenrir')" },
            { label: "GODDESS'S PUNISHMENT", call: "helaAttack('punish')" },
            { label: "SPIKES", call: "helaAttack('spikes')" },
            { label: "DEATH BURST", call: "helaAttack('burst')" },
            { label: "PUNISHMENT BARRAGE", call: "helaAttack('barrage')" }
        ],
        actions: [
            { label: "WALK", fn: "helaWalk" },
            { label: "WARP", fn: "helaWarp" },
            { label: "BLADES", fn: "helaBlades" }
        ]
    });

    var ATLAS = window.HELA_ATLAS, FX = window.HELA_FX;
    var FIRST_MOVE = [7, 14];
    var MOVE_DELAY = { auto: [8, 16], calm: [8, 16], hunt: [1.5, 3.5], rest: [25, 45] };
    var AUTO_ATTACK_CHANCE = 0.35;
    var WARP_CHANCE = 0.35;
    var WALK_SPEED = 60;   // px per second
    var CROW_SPEED = 600;  // px per second
    var BODY_UP = 100;     // feet anchor -> body centre, at 2x
    var EDGE = 80;
    var DBL_MS = 250;

    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var root, sprite, anim, clickTimer, S, FXS;
    var facing = 1;
    var busy = false;
    var pos = { x: 0, y: 0 };

    function rand(min, max) {
        return min + Math.random() * (max - min);
    }

    function on(action) {
        if (typeof charOn !== "function") return true;
        return charOn("hela.show") && (!action || charOn("hela." + action));
    }

    function mode() {
        return typeof charGet === "function" ? charGet("hela.mode", "auto") : "auto";
    }

    /* ---------- Drawing ---------- */
    function play(name, opts) {
        opts = opts || {};
        if (!opts.face) opts.face = facing;
        if (anim) anim();
        anim = S.animate(sprite, name, opts);
    }

    function idle() {
        play("idle");
    }

    function fx(name, x, y, opts) {
        opts = opts || {};
        if (!opts.face) opts.face = facing;
        return FXS.fx(area(), name, x, y, opts);
    }

    /* ---------- Position ---------- */
    function area() {
        return root.parentElement;
    }

    function bounds() {
        var a = area();
        return { x0: EDGE, x1: a.clientWidth - EDGE, y0: 240, y1: a.clientHeight - 20 };
    }

    function clampPt(x, y) {
        var b = bounds();
        return { x: Math.max(b.x0, Math.min(b.x1, x)), y: Math.max(b.y0, Math.min(b.y1, y)) };
    }

    function moveTo(x, y, ms, ease) {
        var p = clampPt(x, y);
        root.style.transition = ms ? "left " + ms + "ms " + (ease || "linear") + ", top " + ms + "ms " + (ease || "linear") : "none";
        root.style.left = p.x + "px";
        root.style.top = p.y + "px";
        pos = p;
        return p;
    }

    function randomSpot() {
        var b = bounds();
        return { x: rand(b.x0, b.x1), y: rand(b.y0, b.y1) };
    }

    function bodyCenter() {
        var a = area().getBoundingClientRect();
        return { x: a.left + pos.x, y: a.top + pos.y - BODY_UP };
    }

    function toLocal(pt) {
        var a = area().getBoundingClientRect();
        return { x: pt.x - a.left, y: pt.y - a.top };
    }

    function faceToward(x) {
        facing = x < pos.x ? -1 : 1;
    }

    /* ---------- Moves ---------- */
    function lock() {
        busy = true;
    }

    function unlock() {
        busy = false;
        root.style.transition = "none";
        idle();
    }

    // Walk (slow) or dissolve into a crow and fly (fast) to x,y; done() runs on arrival (still locked)
    function travel(x, y, fast, done) {
        var p = clampPt(x, y);
        var dist = Math.hypot(p.x - pos.x, p.y - pos.y);
        faceToward(p.x);
        if (dist < 20) return (done || unlock)();
        if (!fast) {
            var ms = Math.max(800, dist / WALK_SPEED * 1000);
            play("walkstart", { done: function () { play("walk"); } });
            moveTo(p.x, p.y, ms);
            return setTimeout(function () {
                play("walkend", { done: done || unlock });
            }, ms);
        }
        var fms = Math.max(300, dist / CROW_SPEED * 1000);
        play("vanish", { done: function () {
            play("crows");
            moveTo(p.x, p.y, fms, "cubic-bezier(.45,0,.35,1)");
            setTimeout(function () {
                if (window.CharGFX) CharGFX.at("flamegreen", pos.x, pos.y);
                play("appear", { done: done || unlock });
            }, fms);
        } });
    }

    function blades() {
        play("blades", { done: unlock });
        [-70, 70].forEach(function (dx, i) {
            setTimeout(function () {
                fx("bladerise", pos.x + dx, pos.y, { done: function () {
                    fx("bladefade", pos.x + dx, pos.y);
                } });
            }, 150 + i * 120);
        });
    }

    /* ---------- Public actions ---------- */
    function act(fn) {
        return function () {
            if (busy || !on()) return false;
            lock();
            fn.apply(null, arguments);
            return true;
        };
    }

    var doWalk = act(function () {
        var r = randomSpot();
        travel(r.x, r.y, false);
    });
    var doWarp = act(function () {
        var r = randomSpot();
        travel(r.x, r.y, true);
    });
    var doBlades = act(function () {
        blades();
        CharStickers.say("Hela summons her Necroswords.");
    });

    /* ---------- Schedule ---------- */
    function tick() {
        if (document.hidden || busy || !on()) return;
        var m = mode();
        if (m === "rest") return;
        if (m === "hunt" && on("hunt") && helaAttack()) return;
        if (m === "auto" && on("hunt") && Math.random() < AUTO_ATTACK_CHANCE && helaAttack()) return;
        var warp = on("warp") && (Math.random() < WARP_CHANCE || !on("walk"));
        if (!warp && !on("walk")) return;
        lock();
        var p = randomSpot();
        travel(p.x, p.y, warp);
    }

    function schedule(range) {
        setTimeout(function () {
            tick();
            schedule(MOVE_DELAY[mode()] || MOVE_DELAY.auto);
        }, rand(range[0], range[1]) * 1000);
    }

    /* ---------- Setup ---------- */
    function build() {
        var desktop = document.getElementById("desktop");
        if (!desktop || !ATLAS || !FX) return false;
        S = CharSprite(ATLAS, { fxClass: "hela-fx", spriteClass: "hela-sprite" });
        FXS = CharSprite({ src: FX.src.main, anims: FX.anims, frames: FX.frames }, { fxClass: "hela-fx", spriteClass: "hela-sprite" });
        root = document.createElement("div");
        root.id = "desk-hela";
        sprite = document.createElement("a");
        sprite.className = "hela-sprite";
        sprite.href = "https://www.marvel.com/characters/hela";
        sprite.target = "_blank";
        sprite.title = "Click: Necroswords / Double-click: Marvel profile / Right-click: Hela settings";
        sprite.setAttribute("aria-label", "Hela");
        sprite.style.backgroundImage = "url('" + ATLAS.src.main + "')";
        root.appendChild(sprite);
        desktop.insertBefore(root, document.getElementById("icon-grid"));
        return true;
    }

    window.helaWalk = doWalk;
    window.helaWarp = doWarp;
    window.helaBlades = doBlades;

    // Internals for hela-attacks.js / char-duels.js
    window.helaAPI = {
        BODY_UP: BODY_UP,
        isFree: function () { return !busy && on() && sprite.style.visibility !== "hidden"; },
        on: on,
        mode: mode,
        lock: lock,
        unlock: unlock,
        play: play,
        idle: idle,
        fx: fx,
        travel: travel,
        moveTo: moveTo,
        bounds: bounds,
        bodyCenter: bodyCenter,
        toLocal: toLocal,
        pos: function () { return pos; },
        face: function (f) { if (f) facing = f; return facing; },
        faceToward: faceToward,
        rand: rand,
        el: function () { return root; }
    };

    document.addEventListener("DOMContentLoaded", function () {
        if (!build()) return;
        var b = bounds();
        moveTo((b.x0 + b.x1) / 2, b.y1 - 30);
        idle();
        root.hidden = !on();

        sprite.addEventListener("click", function (e) {
            e.preventDefault();
            clearTimeout(clickTimer);
            if (!on("click")) return;
            clickTimer = setTimeout(doBlades, DBL_MS);
        });
        sprite.addEventListener("dblclick", function (e) {
            e.preventDefault();
            clearTimeout(clickTimer);
            window.open(sprite.href, "_blank");
        });
        bindCharSettingsMenu(sprite, "HELA");
        document.addEventListener("charsettings", function (e) {
            if (e.detail.key === "hela.show") root.hidden = !e.detail.on;
        });
        window.addEventListener("resize", function () {
            if (!busy) moveTo(pos.x, pos.y);
        });

        if (!reduceMotion) schedule(FIRST_MOVE);
    });
})();
