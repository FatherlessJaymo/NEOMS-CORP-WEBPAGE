/* ============================================================
   CHAR GFX — shared hit sparks, dust, charge-ups and status effects
============================================================ */
// Coordinates are desktop-local (like the chars' own effects) unless the function says client.
(function () {
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var S, SL, layer;

    // Spark + particle burst for each element
    var SPARKS = {
        hit: "pop", fire: "pop", electric: "pop", cosmic: "poppink", sonic: "popgreen", focus: "poppink"
    };
    // Which spark a hit gets, from the move name
    var MOVE_SPARKS = [
        [/shadow|gravity|rift|distort|ominous|giratina/i, "cosmic"],
        [/grimm|flame|fire bat|pillar|balloon/i, "fire"],
        [/lightning|bolt|storm's lightning|laser|trap/i, "electric"],
        [/hela|necro|fenrir|punish|spike|death burst/i, "sonic"],
        [/goo|tendril|symbiote/i, "focus"]
    ];

    function ready() {
        if (S) return true;
        var desktop = document.getElementById("desktop");
        if (!window.GFX_ATLAS || !window.CharSprite || !desktop) return false;
        S = CharSprite({ src: GFX_ATLAS.src.main, anims: GFX_ATLAS.anims, frames: GFX_ATLAS.frames }, { fxClass: "char-gfx", spriteClass: "char-gfx-sprite" });
        if (window.GFX_SPEEDLINES) SL = CharSprite({ src: GFX_SPEEDLINES.src.main, anims: GFX_SPEEDLINES.anims, frames: GFX_SPEEDLINES.frames }, { fxClass: "char-gfx", spriteClass: "char-gfx-sprite" });
        layer = document.createElement("div");
        layer.id = "char-gfx-layer";
        desktop.insertBefore(layer, document.getElementById("icon-grid"));
        return true;
    }

    function local(pt) {
        var r = document.getElementById("desktop").getBoundingClientRect();
        return { x: pt.x - r.left, y: pt.y - r.top };
    }

    function center(el) {
        return CharStickers.center(el.getBoundingClientRect());
    }

    // One effect at a desktop point
    function at(name, x, y, opts) {
        if (!ready() || !GFX_ATLAS.anims[name]) return null;
        return S.fx(layer, name, x, y, opts || {});
    }

    function atClient(name, pt, opts) {
        var p = local(pt);
        return at(name, p.x, p.y, opts);
    }

    // Effect inside another element (moves with it); x, y relative to that element
    function on(el, name, x, y, opts) {
        if (!ready() || !GFX_ATLAS.anims[name]) return null;
        return S.fx(el, name, x, y, opts || {});
    }

    function sparkFor(move) {
        for (var i = 0; i < MOVE_SPARKS.length; i++) if (MOVE_SPARKS[i][0].test(move || "")) return MOVE_SPARKS[i][1];
        return "hit";
    }

    function spark(kind, x, y) {
        kind = SPARKS[kind] ? kind : "hit";
        at(kind, x, y);
        at(SPARKS[kind], x + (Math.random() * 16 - 8), y + (Math.random() * 16 - 8));
    }

    // Full-screen speed lines (big moments only)
    function speedlines() {
        if (reduceMotion || !ready() || !SL) return;
        var d = document.getElementById("desktop");
        var fx = SL.fx(layer, "speedlines", d.clientWidth / 2, d.clientHeight / 2);
        fx.style.transform = "scale(" + Math.max(d.clientWidth / 960, d.clientHeight / 540) + ")";
        fx.style.opacity = "0.55";
    }

    function ko(x, y) {
        at("ko", x, y);
        at("break", x, y);
        speedlines();
    }

    // What a char hit looks like on an enemy / sticker (kind: knock / shake / slice)
    function impact(el, kind, move) {
        if (!el || !el.isConnected) return;
        var p = local(center(el));
        if (kind === "shake") {
            at(el.classList.contains("Goon") ? "blockgoo" : el.classList.contains("Sentinel") ? "break" : "block", p.x, p.y);
            return;
        }
        spark(sparkFor(move), p.x, p.y);
        if (kind === "slice") {
            at("glint", p.x, p.y);
            at("ko", p.x, p.y);
        }
    }

    window.CharGFX = {
        at: at, atClient: atClient, on: on, spark: spark, sparkFor: sparkFor, impact: impact,
        ko: ko, speedlines: speedlines, local: local
    };
})();
