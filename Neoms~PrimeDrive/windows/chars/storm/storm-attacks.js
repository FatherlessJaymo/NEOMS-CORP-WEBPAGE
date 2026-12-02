/* ============================================================
   STORM — sticker attacks
============================================================ */
(function () {
    var PICK = [["strike", 0.3], ["blast", 0.25], ["tornado", 0.2], ["gust", 0.25]];
    var ODDS = { slice: 0.1, knock: 0.6 };
    var STRIKE_ODDS = { slice: 0.2, knock: 0.65 };
    var SUMMON_MS = 600;      // arms raised -> bolt lands
    var BLAST_HIT_MS = 260;   // Attack3 frame 4: lightning leaves her hands
    var BLAST_RANGE = 230;
    var TORNADO_MS = 2600;
    var GUST_MS = 900;

    var R;

    function target(el) {
        if (el && el.isConnected) return R.toLocal(CharStickers.center(el.getBoundingClientRect()));
        var b = R.bounds();
        return { x: R.rand(b.x0 + 150, b.x1 - 150), y: R.rand(b.y0, b.y1 - 120) };
    }

    function hit(el, from, move, odds) {
        if (!el || !el.isConnected || !R.on("hunt")) return;
        var s = target(el);
        CharStickers.hit(el, s.x - from.x, s.y - from.y, { odds: odds || ODDS, slice: R.on("slice"), move: move });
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

    /* ---------- Entry ---------- */
    var MOVES = { strike: strike, blast: blast, tornado: tornado, gust: gust };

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
