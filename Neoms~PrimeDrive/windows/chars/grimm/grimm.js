/* ============================================================
   GRIMM — Troupe Master desktop char
============================================================ */
(function () {
    if (typeof charsRegister === "function") charsRegister({
        name: "GRIMM",
        order: 2,
        choices: [
            {
                key: "grimm.mode",
                label: "MODE",
                def: "auto",
                options: [
                    { value: "auto", label: "AUTO", hint: "Teleports around, sometimes attacks" },
                    { value: "calm", label: "CALM", hint: "Teleports and dashes, never attacks" },
                    { value: "hunt", label: "HUNT", hint: "Hunts enemies constantly" },
                    { value: "rest", label: "REST", hint: "Stays put and idles" }
                ]
            }
        ],
        toggles: [
            { key: "grimm.show", label: "Show on desktop" },
            { key: "grimm.teleport", label: "Teleport around" },
            { key: "grimm.dash", label: "Dash across the screen" },
            { key: "grimm.click", label: "Bow on click" },
            { key: "grimm.hunt", label: "Attack enemies" },
            { key: "grimm.slice", label: "Can defeat enemies with a slice" },
            { key: "grimm.big", label: "Spikes & balloon (big attacks)" },
            { key: "grimm.duel", label: "Automatically duel Giratina" }
        ],
        specials: [
            { label: "SLASH", call: "grimmAttack('slash')" },
            { label: "UPPERCUT", call: "grimmAttack('uppercut')" },
            { label: "BATS", call: "grimmAttack('bats')" },
            { label: "SPIKES", call: "grimmAttack('spikes')" },
            { label: "BALLOON", call: "grimmAttack('balloon')" },
            { label: "SPIRAL DIVE", call: "grimmAttack('dive')" },
            { label: "CAPE SWOOP", call: "grimmAttack('swoop')" },
            { label: "COMBO", call: "grimmAttack('combo')" }
        ],
        actions: [
            { label: "TELEPORT", fn: "grimmTeleport" },
            { label: "DASH", fn: "grimmDash" },
            { label: "BOW", fn: "grimmBow" }
        ]
    });

    var ATLAS = window.GRIMM_ATLAS;
    var FIRST_MOVE = [5, 10];
    var MOVE_DELAY = { auto: [9, 18], calm: [9, 18], hunt: [1.5, 3.5], rest: [20, 40] };
    var AUTO_ATTACK_CHANCE = 0.35;
    var DASH_CHANCE = 0.3;
    var FLOURISH_CHANCE = 0.2;
    var DUEL_CHANCE = 0.06;
    var HIDDEN_MS = 350;
    var DASH_SPEED = 900;
    var DBL_MS = 250;
    var EDGE = 70;
    var ROAR_MS = 1400;
    var BOW_HOLD_MS = 500;
    var TAUNT_MS = 1200;

    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var root, body, sprite, anim, animTimer, clickTimer;
    var facing = -1;
    var busy = false;
    var pos = { x: 0, y: 0 };

    function rand(min, max) {
        return min + Math.random() * (max - min);
    }

    function on(action) {
        if (typeof charOn !== "function") return true;
        return charOn("grimm.show") && (!action || charOn("grimm." + action));
    }

    function mode() {
        return typeof charGet === "function" ? charGet("grimm.mode", "auto") : "auto";
    }

    /* ---------- Drawing ---------- */
    var S = CharSprite(ATLAS, { fxClass: "grimm-fx", spriteClass: "grimm-sprite" });

    // Plays an animation on a sprite element (facing Grimm's way unless told otherwise)
    function animate(el, name, opts) {
        opts = opts || {};
        if (!opts.face) opts.face = facing;
        return S.animate(el, name, opts);
    }

    function play(name, opts) {
        if (anim) anim();
        anim = animate(sprite, name, opts);
    }

    function idle() {
        play("idle");
    }

    // One-shot effect sprite at desktop coordinates
    function fx(name, x, y, opts) {
        opts = opts || {};
        if (!opts.face) opts.face = facing;
        return S.fx(root.parentElement, name, x, y, opts);
    }

    /* ---------- Position ---------- */
    function area() {
        return root.parentElement;
    }

    function bounds() {
        var a = area();
        return { x0: EDGE, x1: a.clientWidth - EDGE, y0: 190, y1: a.clientHeight - 10 };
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
        return { x: rand(b.x0, b.x1), y: rand(b.y0 + 40, b.y1) };
    }

    // Grimm's body centre in viewport coordinates (anchor is at his feet)
    function bodyCenter() {
        var a = area().getBoundingClientRect();
        return { x: a.left + pos.x, y: a.top + pos.y - 70 };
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

    // White burst where a dash starts (streaks point back, behind him)
    function dashFx() {
        fx("dashburst", pos.x - facing * 30, pos.y - 70);
    }

    // Grimm scatters into a swarm of little bats flying off in every direction
    function swarm(x, y, count) {
        for (var i = 0; i < (count || 6); i++) {
            var ang = (i / (count || 6)) * Math.PI * 2 + rand(-0.3, 0.3);
            var dist = rand(160, 280);
            var b = fx("swarm", x, y, { loop: true, face: Math.cos(ang) > 0 ? 1 : -1 });
            b.style.transition = "left 900ms ease-out, top 900ms ease-out, opacity 900ms ease-in";
            (function (b, ang, dist) {
                requestAnimationFrame(function () {
                    b.style.left = x + Math.cos(ang) * dist + "px";
                    b.style.top = y + Math.sin(ang) * dist - 40 + "px";
                    b.style.opacity = "0";
                });
                setTimeout(b.kill, 950);
            })(b, ang, dist);
        }
    }

    function vanish(done) {
        fx("smoke", pos.x, pos.y - 70);
        fx("flash", pos.x, pos.y - 70);
        play("appear", { reverse: true, done: function () {
            sprite.style.visibility = "hidden";
            done();
        } });
    }

    function appear(x, y, done) {
        moveTo(x, y);
        fx("flash", pos.x, pos.y - 70);
        sprite.style.visibility = "";
        play("appear", { done: done });
    }

    // Teleport to x,y (random spot if omitted); calls done() still locked, or unlocks
    function teleport(x, y, done) {
        if (x == null) {
            var r = randomSpot();
            x = r.x; y = r.y;
        }
        vanish(function () {
            setTimeout(function () {
                appear(x, y, done || unlock);
            }, HIDDEN_MS);
        });
    }

    function dash(toX) {
        var b = bounds();
        if (toX == null) toX = pos.x < (b.x0 + b.x1) / 2 ? rand(b.x1 - 200, b.x1) : rand(b.x0, b.x0 + 200);
        faceToward(toX);
        var ms = Math.max(350, Math.abs(toX - pos.x) / DASH_SPEED * 1000);
        play("windup", { done: function () {
            dashFx();
            if (window.CharGFX) CharGFX.at("dashdust", pos.x - facing * 30, pos.y, { face: facing });
            fx("dashtrail", pos.x - facing * 90, pos.y - 60);
            play("lance");
            moveTo(toX, pos.y, ms, "cubic-bezier(.5,0,.3,1)");
            setTimeout(function () {
                if (window.CharGFX) CharGFX.at("stopdust", pos.x + facing * 20, pos.y, { face: facing });
                play("slide", { done: unlock });
            }, ms);
        } });
    }

    function flourish(name) {
        name = name || ["bow", "roar", "taunt"][Math.floor(Math.random() * 3)];
        if (name === "taunt") {
            play("taunt");
            setTimeout(unlock, TAUNT_MS);
            return;
        }
        if (name === "roar") {
            play("roar");
            setTimeout(unlock, ROAR_MS);
            return;
        }
        play("bow", { done: function () {
            setTimeout(function () {
                play("bow", { reverse: true, done: unlock });
            }, BOW_HOLD_MS);
        } });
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

    var doTeleport = act(function () { teleport(); });
    var doDash = act(function () { dash(); });
    var doBow = act(function () {
        flourish("bow");
        CharStickers.say("Grimm bows. Welcome to the Grimm Troupe.");
    });

    /* ---------- Schedule ---------- */
    function tick() {
        if (document.hidden || busy || !on()) return;
        var m = mode();
        if (m === "rest") return;
        if (m === "hunt" && on("hunt") && grimmAttack()) return;
        if (m !== "calm" && on("duel") && Math.random() < DUEL_CHANCE && typeof grimmDuel === "function" && grimmDuel()) return;
        if (m === "auto" && on("hunt") && Math.random() < AUTO_ATTACK_CHANCE && grimmAttack()) return;
        var r = Math.random();
        if (r < FLOURISH_CHANCE) {
            lock();
            flourish();
        } else if (r < FLOURISH_CHANCE + DASH_CHANCE && on("dash")) doDash();
        else if (on("teleport")) doTeleport();
    }

    function schedule(range) {
        setTimeout(function () {
            tick();
            var m = mode();
            schedule(MOVE_DELAY[m] || MOVE_DELAY.auto);
        }, rand(range[0], range[1]) * 1000);
    }

    /* ---------- Setup ---------- */
    function build() {
        var desktop = document.getElementById("desktop");
        if (!desktop || !ATLAS) return false;
        root = document.createElement("div");
        root.id = "desk-grimm";
        sprite = document.createElement("a");
        sprite.className = "grimm-sprite";
        sprite.href = "https://hollowknight.wiki/w/Troupe_Master_Grimm";
        sprite.target = "_blank";
        sprite.title = "Click: Bow / Double-click: Hunter's Journal / Right-click: Grimm settings";
        sprite.setAttribute("aria-label", "Troupe Master Grimm");
        sprite.style.backgroundImage = "url('" + ATLAS.src + "')";
        root.appendChild(sprite);
        desktop.insertBefore(root, document.getElementById("icon-grid"));
        return true;
    }

    window.grimmTeleport = doTeleport;
    window.grimmDash = doDash;
    window.grimmBow = doBow;

    // Internals for grimm-attacks.js / grimm-duel.js
    window.grimmAPI = {
        isFree: function () { return !busy && on() && sprite.style.visibility !== "hidden"; },
        on: on,
        mode: mode,
        lock: lock,
        unlock: unlock,
        play: play,
        idle: idle,
        fx: fx,
        dashFx: dashFx,
        swarm: swarm,
        animate: animate,
        flourish: flourish,
        teleport: teleport,
        vanish: vanish,
        appear: appear,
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
        moveTo(b.x1 - 260, b.y1 - 20);
        idle();
        root.hidden = !on();

        sprite.addEventListener("click", function (e) {
            e.preventDefault();
            clearTimeout(clickTimer);
            if (!on("click")) return;
            clickTimer = setTimeout(doBow, DBL_MS);
        });
        sprite.addEventListener("dblclick", function (e) {
            e.preventDefault();
            clearTimeout(clickTimer);
            window.open(sprite.href, "_blank");
        });
        bindCharSettingsMenu(sprite, "GRIMM");
        document.addEventListener("charsettings", function (e) {
            if (e.detail.key === "grimm.show") root.hidden = !e.detail.on;
        });
        window.addEventListener("resize", function () {
            if (!busy) moveTo(pos.x, pos.y);
        });

        if (!reduceMotion) schedule(FIRST_MOVE);
    });
})();
