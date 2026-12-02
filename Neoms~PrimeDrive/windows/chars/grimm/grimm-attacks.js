/* ============================================================
   GRIMM — sticker attacks
============================================================ */
(function () {
    var BODY_UP = 70; // feet anchor -> body centre
    var PICK = [["slash", 0.3], ["uppercut", 0.25], ["bats", 0.3], ["spikes", 0.1], ["balloon", 0.05]];
    var BIG = { spikes: true, balloon: true };
    var ODDS = { slice: 0.1, knock: 0.6 };
    var BIG_ODDS = { slice: 0.2, knock: 0.65 };
    var BAT_MS = 700;
    var SPIKE_SCALE = 1.6;
    var SPIKE_GAP = 70;
    var CAPE_PLUNGE_MS = 500; // capespike frame 6 (tendrils hit the ground) at 12fps
    var BALLOON_MS = 3200;

    var G, stage;

    function feet(x, y) {
        return { x: x, y: y + BODY_UP };
    }

    // Sticker centre in desktop coordinates (or a random point if there's no sticker)
    function target(el) {
        if (el && el.isConnected) return G.toLocal(CharStickers.center(el.getBoundingClientRect()));
        var b = G.bounds();
        return { x: G.rand(b.x0 + 150, b.x1 - 150), y: G.rand(b.y0, b.y1 - 120) };
    }

    function hit(el, from, move, odds) {
        if (!el || !el.isConnected || !G.on("hunt")) return;
        var s = target(el);
        CharStickers.hit(el, s.x - from.x, s.y - from.y, { odds: odds || ODDS, slice: G.on("slice"), move: move });
    }

    function side() {
        return Math.random() < 0.5 ? -1 : 1;
    }

    function setStage(onOff) {
        if (!stage) {
            stage = document.createElement("div");
            stage.className = "grimm-stage";
            document.body.appendChild(stage);
        }
        stage.classList.toggle("on", onOff);
    }

    /* ---------- Air dash slash ---------- */
    function slash(el) {
        var tc = target(el), s = side();
        var start = feet(tc.x + s * 190, tc.y - 50);
        var end = feet(tc.x - s * 170, tc.y + 30);
        CharStickers.say("GRIMM used AIR DASH SLASH!");
        G.teleport(start.x, start.y, function () {
            G.faceToward(tc.x);
            G.play("windup", { done: function () {
                G.dashFx();
                G.play("slash");
                G.moveTo(end.x, end.y, 380, "cubic-bezier(.6,0,.4,1)");
                setTimeout(function () { hit(el, { x: tc.x + s * 190, y: tc.y - 50 }, "Grimm's slash"); }, 190);
                setTimeout(function () { G.play("recover", { done: G.unlock }); }, 400);
            } });
        });
    }

    /* ---------- Uppercut ---------- */
    function uppercut(el) {
        var tc = target(el);
        var below = feet(tc.x, tc.y + 150);
        CharStickers.say("GRIMM used UPPERCUT!");
        G.teleport(below.x, below.y, function () {
            G.faceToward(tc.x + side() * 50);
            G.play("uppercut");
            var top = feet(tc.x, tc.y - 190);
            G.moveTo(top.x, top.y, 330, "cubic-bezier(.2,.9,.3,1)");
            setTimeout(function () { hit(el, { x: tc.x, y: tc.y + 200 }, "Grimm's uppercut"); }, 150);
            setTimeout(function () {
                G.vanish(function () {
                    setTimeout(function () {
                        var b = G.bounds();
                        G.appear(G.rand(b.x0, b.x1), G.rand(b.y0 + 40, b.y1), G.unlock);
                    }, 400);
                });
            }, 360);
        });
    }

    /* ---------- Fire bats ---------- */
    // One flying bat; onHit(sticker) fires once per sticker the bat touches
    function bat(from, to, ms, onHit, hitList) {
        var ang = Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI;
        var face = to.x >= from.x ? 1 : -1;
        var b = G.fx("bat", from.x, from.y, { loop: true, face: face });
        b.classList.add("grimm-flame");
        b.style.transform = "rotate(" + (face > 0 ? ang : ang - 180) + "deg)";
        requestAnimationFrame(function () {
            b.style.transition = "left " + ms + "ms linear, top " + ms + "ms linear";
            b.style.left = to.x + "px";
            b.style.top = to.y + "px";
        });
        var end = Date.now() + ms;
        (function check() {
            if (!b.isConnected) return;
            if (Date.now() > end) return b.kill();
            var r = b.firstChild.getBoundingClientRect();
            CharStickers.list(true).forEach(function (s) {
                if (hitList.indexOf(s) !== -1 || !CharStickers.overlaps(r, s.getBoundingClientRect())) return;
                hitList.push(s);
                onHit(s);
                var p = G.toLocal(CharStickers.center(r));
                G.fx("burst", p.x, p.y);
            });
            requestAnimationFrame(check);
        })();
        return b;
    }

    function bats(el) {
        var tc = target(el), s = side();
        var spot = feet(tc.x + s * 320, tc.y);
        var hits = [];
        CharStickers.say("GRIMM used FIRE BATS!");
        G.teleport(spot.x, spot.y, function () {
            G.faceToward(tc.x);
            G.play("caperaise", { done: function () {
                G.play("capespread");
                var p = G.pos(), f = G.face();
                var from = { x: p.x + f * 40, y: p.y - BODY_UP - 5 };
                [0, 260, 520].forEach(function (delay, i) {
                    setTimeout(function () {
                        var aim = { x: tc.x + (tc.x - from.x) * 1.2, y: tc.y + (i - 1) * 35 };
                        bat(from, aim, BAT_MS * 1.6, function (st) { hit(st, from, "Grimm's fire bat"); }, hits);
                    }, delay);
                });
                setTimeout(G.unlock, 1500);
            } });
        });
    }

    /* ---------- Spike pillars ---------- */
    function spikes(el) {
        var tc = target(el), s = side();
        var b = G.bounds();
        var ground = G.el().parentElement.clientHeight;
        CharStickers.say("GRIMM summoned PILLARS OF FLAME!");
        G.teleport(tc.x + s * 220, b.y1, function () {
            G.faceToward(tc.x);
            G.play("capespike");
            setTimeout(function () {
                setStage(true);
                var xs = [-2, -1, 0, 1, 2].map(function (k) { return tc.x + k * SPIKE_GAP; });
                xs.forEach(function (x, i) {
                    setTimeout(function () {
                        var sp = G.fx("spike", x, ground, { fps: 14 });
                        sp.style.transform = "scale(" + SPIKE_SCALE + ")";
                    }, i * 70);
                });
                setTimeout(function () {
                    var a = G.el().parentElement.getBoundingClientRect();
                    var reach = 195 * SPIKE_SCALE;
                    CharStickers.list(true).forEach(function (st) {
                        var r = st.getBoundingClientRect();
                        var cx = (r.left + r.right) / 2 - a.left;
                        var inColumn = xs.some(function (x) { return Math.abs(cx - x) < SPIKE_GAP * 0.7; });
                        if (inColumn && r.bottom - a.top > ground - reach) {
                            CharStickers.hit(st, 0, -1, { odds: BIG_ODDS, slice: G.on("slice"), move: "The pillars" });
                        }
                    });
                }, 560);
                setTimeout(function () {
                    setStage(false);
                    G.play("capespike", { reverse: true, fps: 16, done: G.unlock });
                }, 1100);
            }, CAPE_PLUNGE_MS);
        });
    }

    /* ---------- Balloon ---------- */
    function balloon() {
        var a = G.el().parentElement;
        var c = feet(a.clientWidth / 2, a.clientHeight * 0.45);
        var hits = [];
        CharStickers.say("GRIMM inflated into a SPIKED BALLOON!");
        G.teleport(c.x, c.y, function () {
            setStage(true);
            G.play("balloon", { done: function () { G.play("balloonLoop"); } });
            [500, 1300, 2100].forEach(function (delay, wave) {
                setTimeout(function () {
                    var p = G.pos();
                    var from = { x: p.x, y: p.y - BODY_UP };
                    for (var i = 0; i < 8; i++) {
                        var ang = (i / 8) * Math.PI * 2 + wave * 0.39;
                        var to = { x: from.x + Math.cos(ang) * 620, y: from.y + Math.sin(ang) * 620 };
                        bat(from, to, 1200, function (st) { hit(st, from, "A fire bat", BIG_ODDS); }, hits);
                    }
                }, delay);
            });
            setTimeout(function () {
                setStage(false);
                var p = G.pos();
                G.fx("burst", p.x, p.y - BODY_UP);
                G.fx("smoke", p.x, p.y - BODY_UP);
                G.play("stagger", { done: function () {
                    G.play("roar");
                    setTimeout(G.unlock, 900);
                } });
            }, BALLOON_MS);
        });
    }

    /* ---------- Entry ---------- */
    var MOVES = { slash: slash, uppercut: uppercut, bats: bats, spikes: spikes, balloon: balloon };

    function pick() {
        var allowed = PICK.filter(function (p) { return !BIG[p[0]] || G.on("big"); });
        var total = allowed.reduce(function (t, p) { return t + p[1]; }, 0);
        var r = Math.random() * total;
        for (var i = 0; i < allowed.length; i++) {
            r -= allowed[i][1];
            if (r < 0) return allowed[i][0];
        }
        return allowed[0][0];
    }

    window.grimmAttack = function (name, sticker) {
        if (!G || !G.isFree()) return false;
        var auto = !name;
        name = MOVES[name] ? name : pick();
        if (!sticker) sticker = CharStickers.pick();
        if (auto && !sticker && name !== "balloon") return false;
        CharStickers.claim(sticker, 6000);
        G.lock();
        MOVES[name](sticker);
        return true;
    };

    document.addEventListener("DOMContentLoaded", function () {
        G = window.grimmAPI;
        if (window.GRIMM_ATLAS) {
            window.GRIMM_ATLAS.anims.balloonLoop = { frames: ["111", "112", "113", "114"], fps: 10, loop: true, face: -1 };
        }
    });
})();
