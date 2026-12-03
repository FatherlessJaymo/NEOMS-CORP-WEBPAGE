/* ============================================================
   STORM — sticker attacks
============================================================ */
(function () {
    var PICK = [["strike", 0.14], ["blast", 0.12], ["tornado", 0.1], ["gust", 0.12], ["slash", 0.12],
        ["blades", 0.1], ["orb", 0.1], ["dive", 0.08], ["burst", 0.06], ["dash", 0.06]];
    var BURST_RADIUS = 190;
    var DASH_MS = 650;
    var ODDS = { slice: 0.1, knock: 0.6 };
    var STRIKE_ODDS = { slice: 0.2, knock: 0.65 };
    var SUMMON_MS = 600;      // arms raised -> bolt lands
    var BLAST_HIT_MS = 260;   // Attack3 frame 4: lightning leaves her hands
    var BLAST_RANGE = 230;
    var TORNADO_MS = 2600;
    var GUST_MS = 900;

    var R;

    function gfx(name, x, y, opts) {
        if (window.CharGFX) CharGFX.at(name, x, y, opts);
    }

    function target(el) {
        if (el && el.isConnected) return R.toLocal(CharStickers.center(el.getBoundingClientRect()));
        var b = R.bounds();
        return { x: R.rand(b.x0 + 150, b.x1 - 150), y: R.rand(b.y0, b.y1 - 120) };
    }

    function hit(el, from, move, odds) {
        if (!el || !el.isConnected || !R.on("hunt")) return;
        var s = target(el);
        CharStickers.hit(el, s.x - from.x, s.y - from.y, { odds: odds || ODDS, slice: R.on("slice"), hunt: R.mode() === "hunt", move: move });
    }

    function side() {
        return Math.random() < 0.5 ? -1 : 1;
    }

    // Quick white screen flash for lightning
    function flash() {
        var f = document.createElement("div");
        f.className = "storm-flash";
        document.body.appendChild(f);
        setTimeout(function () { f.remove(); }, 260);
    }

    // Moving effect; onHit fires once per sticker it touches
    function sweep(fxEl, toX, toY, ms, onHit) {
        var hits = [];
        requestAnimationFrame(function () {
            fxEl.style.transition = "left " + ms + "ms linear, top " + ms + "ms linear";
            fxEl.style.left = toX + "px";
            fxEl.style.top = toY + "px";
        });
        var end = Date.now() + ms;
        (function check() {
            if (!fxEl.isConnected || Date.now() > end) return;
            var r = fxEl.firstChild.getBoundingClientRect();
            CharStickers.list(true).forEach(function (s) {
                if (hits.indexOf(s) !== -1 || !CharStickers.overlaps(r, s.getBoundingClientRect())) return;
                hits.push(s);
                onHit(s);
            });
            requestAnimationFrame(check);
        })();
    }

    /* ---------- Lightning strike ---------- */
    function strike(el) {
        var tc = target(el), s = side();
        CharStickers.say("STORM called down LIGHTNING!");
        R.travel(tc.x + s * 230, tc.y + R.BODY_UP - 40, true, function () {
            R.faceToward(tc.x);
            R.play("summon", { done: R.unlock });
            setTimeout(function () {
                var ground = el && el.isConnected ? R.toLocal({ x: 0, y: el.getBoundingClientRect().bottom }).y : R.el().parentElement.clientHeight;
                R.fx("bolt", tc.x, ground, { className: "storm-bolt" });
                flash();
                setTimeout(function () { hit(el, { x: tc.x, y: tc.y - 300 }, "The lightning", STRIKE_ODDS); }, 100);
            }, SUMMON_MS);
        });
    }

    /* ---------- Lightning blast ---------- */
    function blast(el) {
        var tc = target(el), s = side();
        CharStickers.say("STORM unleashed a LIGHTNING BLAST!");
        R.travel(tc.x + s * BLAST_RANGE, tc.y + R.BODY_UP, true, function () {
            R.faceToward(tc.x);
            R.play("blast", { done: R.unlock });
            setTimeout(function () {
                flash();
                hit(el, { x: tc.x + s * BLAST_RANGE, y: tc.y }, "Storm's lightning blast");
            }, BLAST_HIT_MS);
        });
    }

    /* ---------- Tornado ---------- */
    function tornado(el) {
        var tc = target(el), b = R.bounds();
        var startX = tc.x < (b.x0 + b.x1) / 2 ? b.x0 + 40 : b.x1 - 40;
        var endX = startX < tc.x ? b.x1 + 100 : b.x0 - 100;
        var ground = Math.min(b.y1, tc.y + 160);
        CharStickers.say("STORM conjured a TORNADO!");
        R.travel(startX, ground, true, function () {
            R.faceToward(endX);
            R.play("spin");
            var origin = R.pos();
            var fromX = origin.x;
            ground = origin.y;
            R.fx("tornadoin", fromX, ground, { done: function () {
                var t = R.fx("tornado", fromX, ground, { loop: true });
                sweep(t, endX, ground, TORNADO_MS, function (st) {
                    hit(st, { x: R.toLocal(CharStickers.center(t.getBoundingClientRect())).x, y: ground + 200 }, "The tornado");
                });
                setTimeout(function () {
                    var x = t.isConnected ? R.toLocal(t.getBoundingClientRect()).x : endX;
                    t.kill();
                    R.fx("tornadoout", x, ground);
                }, TORNADO_MS);
                setTimeout(R.unlock, 900);
            } });
        });
    }

    /* ---------- Wind gust ---------- */
    function gust(el) {
        var tc = target(el), s = side();
        CharStickers.say("STORM summoned a WIND GUST!");
        R.travel(tc.x + s * 300, tc.y + R.BODY_UP, true, function () {
            R.faceToward(tc.x);
            R.play("gust", { done: R.unlock });
            setTimeout(function () {
                var f = R.face(), p = R.pos();
                var from = { x: p.x + f * 80, y: p.y - R.BODY_UP };
                R.fx("gustin", from.x, from.y);
                var g = R.fx("gustfly", from.x, from.y, { loop: true });
                sweep(g, from.x + f * 700, from.y, GUST_MS, function (st) {
                    hit(st, { x: from.x, y: from.y }, "The wind gust");
                });
                setTimeout(function () {
                    var q = R.toLocal(CharStickers.center(g.firstChild.getBoundingClientRect()));
                    g.kill();
                    R.fx("gustout", q.x, q.y);
                }, GUST_MS);
            }, 350);
        });
    }

    /* ---------- Close-range moves ---------- */
    // Fly beside the sticker, play a move and land hits at the given times (ms)
    function closeMove(el, gap, anim, hits, say, move) {
        var tc = target(el), s = side();
        CharStickers.say(say);
        R.travel(tc.x + s * gap, tc.y + R.BODY_UP, true, function () {
            R.faceToward(tc.x);
            R.play(anim, { done: R.unlock });
            hits.forEach(function (ms) {
                setTimeout(function () { hit(el, R.toLocal(R.bodyCenter()), move); }, ms);
            });
        });
    }

    function windSlash(el) {
        closeMove(el, 150, "windslash", [260], "STORM used WIND SLASH!", "Storm's wind slash");
    }

    function windBlades(el) {
        closeMove(el, 170, "windblades", [200, 420], "STORM sent out WIND BLADES!", "A wind blade");
    }

    function ballLightning(el) {
        var tc = target(el), s = side();
        CharStickers.say("STORM conjured BALL LIGHTNING!");
        R.travel(tc.x + s * 130, tc.y + R.BODY_UP - 30, true, function () {
            R.faceToward(tc.x);
            var c = R.toLocal(R.bodyCenter());
            gfx("chargeblue", c.x + R.face() * 30, c.y + 20);
            R.play("orb", { done: R.unlock });
            setTimeout(function () {
                flash();
                hit(el, R.toLocal(R.bodyCenter()), "Ball lightning", STRIKE_ODDS);
            }, 300);
        });
    }

    function diveBomb(el) {
        var tc = target(el), s = side();
        CharStickers.say("STORM dove from the sky!");
        R.travel(tc.x - s * 200, tc.y + R.BODY_UP - 230, true, function () {
            R.faceToward(tc.x);
            R.play("jump", { done: function () {
                R.play("airstart", { done: function () {
                    R.play("dive");
                    var t = target(el && el.isConnected ? el : null);
                    R.moveTo(t.x, t.y + R.BODY_UP - 20, 360, "ease-in");
                    setTimeout(function () {
                        hit(el, { x: t.x - s * 100, y: t.y - 200 }, "Storm's dive", STRIKE_ODDS);
                        gfx("landdust", t.x, t.y + R.BODY_UP - 20);
                        gfx("jumpdust", t.x, t.y + R.BODY_UP - 20);
                        R.play("airland", { done: function () { R.play("land", { done: R.unlock }); } });
                    }, 360);
                } });
            } });
        });
    }

    function windBurst(el) {
        var tc = target(el);
        CharStickers.say("STORM unleashed a WIND BURST!");
        R.travel(tc.x + side() * 110, tc.y + R.BODY_UP, true, function () {
            var c = R.toLocal(R.bodyCenter());
            gfx("charge", c.x, c.y);
            R.play("chargestart", { done: function () {
                gfx("flight", c.x, c.y + R.BODY_UP - 10);
                R.play("charged", { done: R.unlock });
                setTimeout(function () {
                    var c = R.toLocal(R.bodyCenter());
                    CharStickers.list(true).forEach(function (st) {
                        var p = target(st);
                        if (Math.hypot(p.x - c.x, p.y - c.y) <= BURST_RADIUS) hit(st, c, "The wind burst");
                    });
                }, 250);
            } });
        });
    }

    function hurricaneDash(el) {
        var tc = target(el), s = side();
        CharStickers.say("STORM tore through in a HURRICANE DASH!");
        R.travel(tc.x + s * 320, tc.y + R.BODY_UP, true, function () {
            R.faceToward(tc.x);
            R.play("sprint", { done: R.unlock });
            var from = R.pos();
            setTimeout(function () {
                gfx("dashdust", from.x, from.y, { face: -s });
                R.moveTo(tc.x - s * 260, from.y, DASH_MS, "cubic-bezier(.5,0,.5,1)");
                setTimeout(function () {
                    hit(el, { x: from.x, y: from.y - R.BODY_UP }, "Storm's hurricane dash");
                }, DASH_MS / 2);
            }, 120);
        });
    }

    /* ---------- Entry ---------- */
    var MOVES = {
        strike: strike, blast: blast, tornado: tornado, gust: gust, slash: windSlash, blades: windBlades,
        orb: ballLightning, dive: diveBomb, burst: windBurst, dash: hurricaneDash
    };

    function pick() {
        var r = Math.random();
        for (var i = 0; i < PICK.length; i++) {
            r -= PICK[i][1];
            if (r < 0) return PICK[i][0];
        }
        return PICK[0][0];
    }

    window.stormAttack = function (name, sticker) {
        if (!R || !R.isFree()) return false;
        var auto = !name;
        name = MOVES[name] ? name : pick();
        if (!sticker) sticker = CharStickers.pick();
        if (auto && !sticker) return false;
        CharStickers.claim(sticker, 6000);
        R.lock();
        MOVES[name](sticker);
        return true;
    };

    // Shared with storm-weather.js
    window.stormFlash = flash;

    document.addEventListener("DOMContentLoaded", function () {
        R = window.stormAPI;
    });
})();
