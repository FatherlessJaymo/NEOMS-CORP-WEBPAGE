/* ============================================================
   STORM — Ororo Munroe desktop char (Marvel Cosmic Invasion sprites)
============================================================ */
(function () {
    if (typeof charsRegister === "function") charsRegister({
        name: "STORM",
        order: 3,
        choices: [
            {
                key: "storm.mode",
                label: "MODE",
                def: "auto",
                options: [
                    { value: "auto", label: "AUTO", hint: "Drifts around, sometimes attacks" },
                    { value: "calm", label: "CALM", hint: "Floats and flies, never attacks" },
                    { value: "hunt", label: "HUNT", hint: "Hunts enemies constantly" },
                    { value: "rest", label: "REST", hint: "Hovers in place" }
                ]
            },
            {
                key: "storm.outfit",
                label: "OUTFIT",
                def: "classic",
                options: [
                    { value: "classic", label: "CLASSIC", hint: "Classic black costume" },
                    { value: "wakanda", label: "WAKANDA", hint: "White Wakandan Queen costume" },
                    { value: "random", label: "RANDOM", hint: "A random costume each visit" }
                ]
            }
        ],
        toggles: [
            { key: "storm.show", label: "Show on desktop" },
            { key: "storm.fly", label: "Fly around" },
            { key: "storm.click", label: "Spin on click" },
            { key: "storm.hunt", label: "Attack enemies" },
            { key: "storm.slice", label: "Can defeat enemies with a slice" },
            { key: "storm.weather", label: "Storm event (darkens the desktop)" }
        ],
        specials: [
            { label: "STRIKE", call: "stormAttack('strike')" },
            { label: "BLAST", call: "stormAttack('blast')" },
            { label: "TORNADO", call: "stormAttack('tornado')" },
            { label: "GUST", call: "stormAttack('gust')" },
            { label: "WIND SLASH", call: "stormAttack('slash')" },
            { label: "WIND BLADES", call: "stormAttack('blades')" },
            { label: "BALL LIGHTNING", call: "stormAttack('orb')" },
            { label: "DIVE BOMB", call: "stormAttack('dive')" },
            { label: "WIND BURST", call: "stormAttack('burst')" },
            { label: "HURRICANE DASH", call: "stormAttack('dash')" },
            { label: "STORM", call: "stormWeather()" }
        ],
        actions: [
            { label: "FLY", fn: "stormFly" },
            { label: "SUMMON", fn: "stormWarp" },
            { label: "SPIN", fn: "stormSpin" }
        ]
    });

    var ATLAS = window.STORM_ATLAS, FX = window.STORM_FX;
    var FIRST_MOVE = [6, 12];
    var MOVE_DELAY = { auto: [8, 16], calm: [8, 16], hunt: [1.5, 3.5], rest: [25, 45] };
    var AUTO_ATTACK_CHANCE = 0.35;
    var WEATHER_CHANCE = 0.04;
    var FLY_CHANCE = 0.35;
    var DRIFT_SPEED = 70;
    var FLY_SPEED = 520;
    var BODY_UP = 95; // feet anchor -> body centre, at 2x
    var EDGE = 80;
    var DBL_MS = 250;

    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var root, sprite, anim, clickTimer, S, FXS;
    var facing = 1;
    var busy = false;
    var pos = { x: 0, y: 0 };
    var outfit = "classic";

    function rand(min, max) {
        return min + Math.random() * (max - min);
    }

    function on(action) {
        if (typeof charOn !== "function") return true;
        return charOn("storm.show") && (!action || charOn("storm." + action));
    }

    function mode() {
        return typeof charGet === "function" ? charGet("storm.mode", "auto") : "auto";
    }

    /* ---------- Drawing ---------- */
    function applyOutfit() {
        var pick = typeof charGet === "function" ? charGet("storm.outfit", "classic") : "classic";
        outfit = pick === "random" ? (Math.random() < 0.5 ? "classic" : "wakanda") : pick;
        if (sprite) sprite.style.backgroundImage = "url('" + ATLAS.src[outfit] + "')";
    }

    function play(name, opts) {
        opts = opts || {};
        if (!opts.face) opts.face = facing;
        if (anim) anim();
        anim = S.animate(sprite, name, opts);
    }

    function idle() {
        play("idle");
    }

    // Effect from storm-fx.png at desktop coordinates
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
        return { x0: EDGE, x1: a.clientWidth - EDGE, y0: 230, y1: a.clientHeight - 20 };
    }

    function clampPt(x, y) {
        var b = bounds();
        return { x: Math.max(b.x0, Math.min(b.x1, x)), y: Math.max(b.y0, Math.min(b.y1, y)) };
    }

    function moveTo(x, y, ms, ease) {
        var p = clampPt(x, y);
        root.style.transition = ms ? "left " + ms + "ms " + (ease || "ease-in-out") + ", top " + ms + "ms " + (ease || "ease-in-out") : "none";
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

    // Slow drift (float) or fast flight to x,y; done() runs on arrival (still locked)
    function travel(x, y, fast, done) {
        var p = clampPt(x, y);
        var dist = Math.sqrt(Math.pow(p.x - pos.x, 2) + Math.pow(p.y - pos.y, 2));
        faceToward(p.x);
        if (dist < 20) return (done || unlock)();
        if (!fast) {
            var ms = Math.max(1200, dist / DRIFT_SPEED * 1000);
            play("walkstart", { done: function () { play("float"); } });
            moveTo(p.x, p.y, ms, "cubic-bezier(.37,0,.63,1)");
            return setTimeout(function () {
                play("walkend", { done: done || unlock });
            }, ms);
        }
        var fms = Math.max(350, dist / FLY_SPEED * 1000);
        play("flystart", { done: function () {
            if (window.CharGFX) CharGFX.at("flight", pos.x, pos.y);
            play("fly");
            moveTo(p.x, p.y, fms, "cubic-bezier(.5,0,.3,1)");
            setTimeout(function () {
                if (window.CharGFX) CharGFX.at("landdust", p.x, p.y);
                play("flyend", { done: done || unlock });
            }, fms);
        } });
    }

    function spin() {
        play("dodge", { done: unlock });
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

    var doFly = act(function () {
        var r = randomSpot();
        travel(r.x, r.y, true);
    });
    function summon() {
        if (!root || busy) return false;
        lock();
        var wasHidden = !on();
        var out = FX.anims.beamout;
        if (wasHidden) beamIn();
        else {
            fx("beamout", pos.x, pos.y);
            setTimeout(function () { sprite.style.visibility = "hidden"; }, 5 * 1000 / out.fps);
            setTimeout(beamIn, out.frames.length * 1000 / out.fps);
        }
        function beamIn() {
            var spot = randomSpot();
            sprite.style.visibility = "hidden";
            moveTo(spot.x, spot.y);
            if (wasHidden) setChar("storm.show", true);
            var beam = FX.anims.beamin;
            fx("beamin", pos.x, pos.y, { done: function () { play("intro", { done: unlock }); } });
            // Reveal Storm while the beam still surrounds her.
            setTimeout(function () {
                sprite.style.visibility = "";
            }, (beam.frames.length - 5) * 1000 / beam.fps);
        }
        return true;
    }
    var doSpin = act(function () { spin(); });

    /* ---------- Schedule ---------- */
    function tick() {
        if (document.hidden || busy || !on()) return;
        var m = mode();
        if (m === "rest") return;
        if (m === "hunt" && on("hunt") && stormAttack()) return;
        if (m !== "calm" && on("weather") && Math.random() < WEATHER_CHANCE && typeof stormWeather === "function" && stormWeather()) return;
        if (m === "auto" && on("hunt") && Math.random() < AUTO_ATTACK_CHANCE && stormAttack()) return;
        if (!on("fly")) return;
        var r = Math.random();
        lock();
        var p = randomSpot();
        travel(p.x, p.y, r < FLY_CHANCE);
    }

    function schedule(range) {
        setTimeout(function () {
            tick();
            schedule(MOVE_DELAY[mode()] || MOVE_DELAY.auto);
        }, rand(range[0], range[1]) * 1000);
    }

    /* ---------- Setup ---------- */
    function effectAtlas() {
        var frames = Object.assign({}, FX.frames);
        // The source cells include transparent space below the effects.
        // Shift their anchors together so the frames retain their alignment.
        var padding = { bolt: 300, beamin: 156, tornadoin: 192, tornado: 192, tornadoout: 192 };
        Object.keys(padding).forEach(function (name) {
            FX.anims[name].frames.forEach(function (key) {
                var frame = FX.frames[key].slice();
                frame[5] -= padding[name];
                frames[key] = frame;
            });
        });
        return { src: FX.src.main, anims: FX.anims, frames: frames };
    }

    function build() {
        var desktop = document.getElementById("desktop");
        if (!desktop || !ATLAS || !FX) return false;
        S = CharSprite(ATLAS, { fxClass: "storm-fx", spriteClass: "storm-sprite" });
        FXS = CharSprite(effectAtlas(), { fxClass: "storm-fx", spriteClass: "storm-sprite" });
        root = document.createElement("div");
        root.id = "desk-storm";
        sprite = document.createElement("a");
        sprite.className = "storm-sprite";
        sprite.href = "https://www.marvel.com/characters/storm-ororo-munroe";
        sprite.target = "_blank";
        sprite.title = "Click: Spin / Double-click: Marvel profile / Right-click: Storm settings";
        sprite.setAttribute("aria-label", "Storm");
        root.appendChild(sprite);
        desktop.insertBefore(root, document.getElementById("icon-grid"));
        applyOutfit();
        return true;
    }

    window.stormFly = doFly;
    window.stormWarp = summon;
    window.stormSpin = doSpin;

    // Internals for storm-attacks.js / storm-weather.js
    window.stormAPI = {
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
        moveTo(b.x0 + 260, b.y1 - 40);
        idle();
        root.hidden = !on();

        sprite.addEventListener("click", function (e) {
            e.preventDefault();
            clearTimeout(clickTimer);
            if (!on("click")) return;
            clickTimer = setTimeout(doSpin, DBL_MS);
        });
        sprite.addEventListener("dblclick", function (e) {
            e.preventDefault();
            clearTimeout(clickTimer);
            window.open(sprite.href, "_blank");
        });
        bindCharSettingsMenu(sprite, "STORM");
        document.addEventListener("charsettings", function (e) {
            if (e.detail.key === "storm.show") {
                root.hidden = !e.detail.on;
                if (e.detail.on && !busy) {
                    lock();
                    play("intro", { done: unlock });
                }
            }
            if (e.detail.key === "storm.outfit") applyOutfit();
        });
        window.addEventListener("resize", function () {
            if (!busy) moveTo(pos.x, pos.y);
        });

        if (!reduceMotion) schedule(FIRST_MOVE);
    });
})();
