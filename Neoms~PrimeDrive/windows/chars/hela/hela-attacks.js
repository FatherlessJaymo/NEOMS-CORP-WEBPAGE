/* ============================================================
   HELA — sticker attacks
============================================================ */
(function () {
    var PICK = [["blades", 0.22], ["fenrir", 0.22], ["punish", 0.18], ["spikes", 0.18], ["burst", 0.1], ["barrage", 0.1]];
    var BARRAGE_THROWS = [550, 1150, 1750, 2350];  // ms into the 75-frame throw
    var ODDS = { slice: 0.1, knock: 0.6 };
    var STRONG_ODDS = { slice: 0.2, knock: 0.65 };
    var BLADE_MS = 450;
    var WOLF_MS = 1100;
    var ORB_MS = 550;
    var SPIKE_MS = 900;
    var BURST_RADIUS = 210;
    var BURST_HIT_MS = 560;  // Attackaoe frame 10: the blades are fully out

    var H;

    function gfx(name, x, y, opts) {
        if (window.CharGFX) CharGFX.at(name, x, y, opts);
    }

    // Green energy gathering in her raised hand
    function chargeHand() {
        var p = H.pos();
        gfx("chargegreen", p.x + H.face() * 50, p.y - H.BODY_UP - 40);
    }

    function target(el) {
        if (el && el.isConnected) return H.toLocal(CharStickers.center(el.getBoundingClientRect()));
        var b = H.bounds();
        return { x: H.rand(b.x0 + 150, b.x1 - 150), y: H.rand(b.y0, b.y1 - 120) };
    }

    function hit(el, from, move, odds) {
        if (!el || !el.isConnected || !H.on("hunt")) return;
        var s = target(el);
        CharStickers.hit(el, s.x - from.x, s.y - from.y, { odds: odds || ODDS, slice: H.on("slice"), hunt: H.mode() === "hunt", move: move });
    }

    function side() {
        return Math.random() < 0.5 ? -1 : 1;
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

    function finish(fxEl, endName) {
        var a = H.toLocal(CharStickers.center(fxEl.firstChild.getBoundingClientRect()));
        fxEl.kill();
        if (endName) H.fx(endName, a.x, a.y);
    }

    /* ---------- Necroswords ---------- */
    function blades(el) {
        var tc = target(el), s = side();
        CharStickers.say("HELA hurled her NECROSWORDS!");
        H.travel(tc.x + s * 260, tc.y + H.BODY_UP, true, function () {
            H.faceToward(tc.x);
            H.play("blades", { done: H.unlock });
            var p = H.pos();
            [-60, 0, 60].forEach(function (dy, i) {
                setTimeout(function () {
                    var from = { x: p.x - s * 40, y: p.y - H.BODY_UP + dy };
                    var enemy = el && el.isConnected ? el : CharStickers.pick();
                    var to = enemy ? target(enemy) : { x: from.x - s * 500, y: from.y };
                    var face = to.x >= from.x ? 1 : -1;
                    var b = H.fx("bladefly", from.x, from.y, { loop: true, face: face });
                    var start = performance.now();
                    (function fly(now) {
                        if (!b.isConnected) return;
                        if (enemy && enemy.isConnected) to = target(enemy);
                        var t = Math.min(1, (now - start) / BLADE_MS);
                        var x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t;
                        b.style.left = x + "px";
                        b.style.top = y + "px";
                        b.style.rotate = Math.atan2(to.y - from.y, (to.x - from.x) * face) * 180 / Math.PI * face + "deg";
                        if (t < 1) return requestAnimationFrame(fly);
                        finish(b, "bladeend");
                        hit(enemy, from, "Hela's Necrosword");
                    })(start);
                }, 250 + i * 140);
            });
        });
    }

    /* ---------- Fenrir ---------- */
    function fenrir(el) {
        var tc = target(el), s = side();
        CharStickers.say("HELA unleashed FENRIR!");
        H.travel(tc.x + s * 320, tc.y + H.BODY_UP, true, function () {
            H.faceToward(tc.x);
            H.play("fenrir", { done: H.unlock });
            gfx("flamegreen", H.pos().x + H.face() * 40, H.pos().y);
            setTimeout(function () {
                var f = H.face(), p = H.pos();
                var from = { x: p.x + f * 60, y: p.y - H.BODY_UP + 30 };
                var w = H.fx("wolf", from.x, from.y, { loop: true });
                sweep(w, from.x + f * 760, from.y, WOLF_MS, function (st) { hit(st, from, "Fenrir"); });
                setTimeout(function () { finish(w, "wolfend"); }, WOLF_MS);
            }, 300);
        });
    }

    /* ---------- Goddess's Punishment ---------- */
    function punish(el) {
        var tc = target(el), s = side();
        CharStickers.say("HELA called down GODDESS'S PUNISHMENT!");
        H.travel(tc.x + s * 300, tc.y + H.BODY_UP, true, function () {
            H.faceToward(tc.x);
            H.play("punish", { done: H.unlock });
            chargeHand();
            setTimeout(function () {
                var p = H.pos(), f = H.face();
                var from = { x: p.x + f * 50, y: p.y - H.BODY_UP - 40 };
                var to = target(el && el.isConnected ? el : null);
                var orb = H.fx("orb", from.x, from.y, { loop: true });
                sweep(orb, to.x, to.y, ORB_MS, function () {});
                setTimeout(function () {
                    finish(orb, "boom");
                    hit(el, from, "Goddess's Punishment", STRONG_ODDS);
                }, ORB_MS);
            }, 600);
        });
    }

    /* ---------- Punishment barrage ---------- */
    function barrage(el) {
        var tc = target(el), s = side();
        CharStickers.say("HELA unleashed a PUNISHMENT BARRAGE!");
        H.travel(tc.x + s * 320, tc.y + H.BODY_UP, true, function () {
            H.faceToward(tc.x);
            H.play("barrage", { done: H.unlock });
            chargeHand();
            BARRAGE_THROWS.forEach(function (ms) {
                setTimeout(function () {
                    var p = H.pos(), f = H.face();
                    var from = { x: p.x + f * 50, y: p.y - H.BODY_UP - 40 };
                    var enemy = el && el.isConnected ? el : CharStickers.pick();
                    var to = enemy ? target(enemy) : { x: from.x + f * 400, y: from.y };
                    var orb = H.fx("orb", from.x, from.y, { loop: true });
                    sweep(orb, to.x, to.y, ORB_MS, function () {});
                    setTimeout(function () {
                        finish(orb, "boomair");
                        hit(enemy, from, "Goddess's Punishment");
                    }, ORB_MS);
                }, ms);
            });
        });
    }

    /* ---------- Spikes ---------- */
    function spikes(el) {
        var tc = target(el), s = side();
        var ground = Math.min(H.bounds().y1, tc.y + 40);
        CharStickers.say("HELA raised a wall of SPIKES!");
        H.travel(tc.x + s * 280, ground, true, function () {
            H.faceToward(tc.x);
            H.play("spikes", { done: H.unlock });
            setTimeout(function () {
                var f = H.face(), p = H.pos();
                var y = p.y - 40;
                H.fx("spikestart", p.x + f * 40, y, { done: function () {
                    var sp = H.fx("spikes", p.x + f * 40, y, { loop: true });
                    sweep(sp, p.x + f * 640, y, SPIKE_MS, function (st) { hit(st, { x: p.x, y: y + 100 }, "Hela's spikes"); });
                    setTimeout(function () { finish(sp, "spikeend"); }, SPIKE_MS);
                } });
            }, 380);
        });
    }

    /* ---------- Death burst ---------- */
    function burst(el) {
        var tc = target(el);
        CharStickers.say("HELA unleashed a DEATH BURST!");
        H.travel(tc.x + side() * 90, tc.y + H.BODY_UP, true, function () {
            H.play("aoe", { done: H.unlock });
            setTimeout(function () {
                var c = H.toLocal(H.bodyCenter());
                gfx("nova", c.x, c.y);
                CharStickers.list(true).forEach(function (st) {
                    var p = target(st);
                    if (Math.hypot(p.x - c.x, p.y - c.y) <= BURST_RADIUS) hit(st, c, "The death burst", STRONG_ODDS);
                });
            }, BURST_HIT_MS);
        });
    }

    /* ---------- Entry ---------- */
    var MOVES = { blades: blades, fenrir: fenrir, punish: punish, spikes: spikes, burst: burst, barrage: barrage };

    function pick() {
        var r = Math.random();
        for (var i = 0; i < PICK.length; i++) {
            r -= PICK[i][1];
            if (r < 0) return PICK[i][0];
        }
        return PICK[0][0];
    }

    window.helaAttack = function (name, sticker) {
        if (!H || !H.isFree()) return false;
        var auto = !name;
        name = MOVES[name] ? name : pick();
        if (!sticker) sticker = CharStickers.pick();
        if (auto && !sticker) return false;
        CharStickers.claim(sticker, 6000);
        H.lock();
        MOVES[name](sticker);
        return true;
    };

    document.addEventListener("DOMContentLoaded", function () {
        H = window.helaAPI;
    });
})();
