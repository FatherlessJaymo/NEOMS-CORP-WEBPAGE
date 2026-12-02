/* ============================================================
   GIRATINA — special attacks
============================================================ */
(function () {
    var SIDE_GAP = 110;
    var PORTAL_DROP = 30;
    var HIDE_MS = 700;
    var DASH_MS = 700;
    var DISTORT_MS = 3500;
    var SPECIAL_ODDS = { slice: 0.25, knock: 0.65 };
    var COMBO_ODDS = { slice: 0.35, knock: 0.6 };
    var PICK = [["force", 0.45], ["split", 0.35], ["combo", 0.2]];
    var DASH_EASE = "cubic-bezier(.6,-0.15,.25,1.1)";

    var api;

    function G() {
        return api.el();
    }

    function area() {
        return G().parentElement;
    }

    function local(pt) {
        var a = area().getBoundingClientRect();
        return { x: pt.x - a.left, y: pt.y - a.top };
    }

    function bodyCenter(el) {
        return local(api.center((el || G()).getBoundingClientRect()));
    }

    function placeAt(el, x, y, ms) {
        var b = api.bounds();
        var w = G().offsetWidth, h = G().offsetHeight;
        el.style.transition = ms ? "left " + ms + "ms " + DASH_EASE + ", top " + ms + "ms " + DASH_EASE : "none";
        el.style.left = Math.max(0, Math.min(b.w, x - w / 2)) + "px";
        el.style.top = Math.max(0, Math.min(b.h, y - h / 2)) + "px";
    }

    function run(steps) {
        var t = 0;
        steps.forEach(function (s) {
            setTimeout(s[0], t);
            t += s[1];
        });
        return t;
    }

    /* ---------- Pieces ---------- */
    function portal(x, y) {
        var p = document.createElement("div");
        p.className = "gira-portal";
        p.style.left = x + "px";
        p.style.top = y + PORTAL_DROP + "px";
        area().insertBefore(p, G());
        requestAnimationFrame(function () {
            p.classList.add("open");
        });
        p.close = function () {
            p.classList.remove("open");
            setTimeout(function () { p.remove(); }, 400);
        };
        return p;
    }

    function sink(spriteEl) {
        return spriteEl.animate(
            [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(40px) scale(.55)" }],
            { duration: 500, easing: "ease-in", fill: "forwards" }
        );
    }

    function emerge(spriteEl) {
        return spriteEl.animate(
            [{ opacity: 0, transform: "translateY(40px) scale(.55)" }, { opacity: 1, transform: "none" }],
            { duration: 400, easing: "ease-out", fill: "forwards" }
        );
    }

    function reappear(spriteEl, sunk) {
        var anim = emerge(spriteEl);
        anim.onfinish = function () {
            sunk.cancel();
            anim.cancel();
        };
    }

    function clone(x, y, dir) {
        var c = document.createElement("div");
        c.className = "gira-clone" + (api.isShiny() ? " shiny" : "");
        var s = document.createElement("span");
        s.className = "giratina-sprite";
        c.appendChild(s);
        area().insertBefore(c, G());
        placeAt(c, x, y);
        c.sprite = s;
        c.frame = 0;
        c.face = function (d) {
            s.style.setProperty("--col", d);
        };
        c.show = function (row) {
            clearInterval(c.flap);
            s.style.setProperty("--row", row);
        };
        c.flapping = function () {
            clearInterval(c.flap);
            c.flap = setInterval(function () {
                c.frame = 1 - c.frame;
                s.style.setProperty("--row", api.ROW.move + c.frame);
            }, 110);
        };
        c.kill = function () {
            clearInterval(c.flap);
            c.remove();
        };
        c.face(dir);
        c.show(api.ROW.move);
        return c;
    }

    function cloneSlash(c) {
        var t = 0;
        api.SLASH_STEPS.forEach(function (s) {
            setTimeout(function () { c.show(api.ROW[s[0]]); }, t);
            t += s[1];
        });
    }

    function xSlash(x, y) {
        var fx = document.createElement("div");
        fx.className = "gira-xslash";
        fx.style.left = x + "px";
        fx.style.top = y + "px";
        area().appendChild(fx);
        setTimeout(function () { fx.remove(); }, 700);
    }

    function targetPoint(sticker) {
        if (sticker && sticker.isConnected) return bodyCenter(sticker);
        var b = api.bounds(), w = G().offsetWidth, h = G().offsetHeight;
        return { x: api.rand(w / 2 + SIDE_GAP, b.w + w / 2 - SIDE_GAP), y: api.rand(h / 2 + 30, b.h + h / 2) };
    }

    function hit(sticker, from, odds) {
        if (!sticker || !sticker.isConnected || !api.on("hunt")) return;
        var s = bodyCenter(sticker);
        api.clawEffect(sticker, s.x - from.x, s.y - from.y, odds);
    }

    /* ---------- Shadow Force ---------- */
    function shadowForce(sticker) {
        var sp = api.sprite();
        var p1, p2, sunk, dest, tc;
        api.lock();
        api.say("GIRATINA used SHADOW FORCE!");
        run([
            [function () {
                var c = bodyCenter();
                p1 = portal(c.x, c.y);
                api.pose([["charge", 500]]);
            }, 500],
            [function () { sunk = sink(sp); }, 500],
            [function () { p1.close(); }, HIDE_MS],
            [function () {
                tc = targetPoint(sticker);
                var side = Math.random() < 0.5 ? -1 : 1;
                dest = { x: tc.x + side * SIDE_GAP, y: tc.y };
                placeAt(G(), dest.x, dest.y);
                dest = bodyCenter();
                api.face(api.dirFor(tc.x - dest.x, tc.y - dest.y));
                p2 = portal(dest.x, dest.y);
            }, 300],
            [function () { reappear(sp, sunk); }, 400],
            [function () { api.pose(api.SLASH_STEPS); }, api.SLASH_STEPS[0][1]],
            [function () { hit(sticker, dest, SPECIAL_ODDS); }, 440],
            [function () {
                p2.close();
                G().style.transition = "";
                api.unlock();
            }, 0]
        ]);
    }

    /* ---------- Split strike ---------- */
    function splitStrike(sticker) {
        var start = bodyCenter();
        var tc = targetPoint(sticker);
        var side = start.x < tc.x ? -1 : 1;
        var mine = { x: tc.x + side * SIDE_GAP, y: tc.y };
        var theirs = { x: tc.x - side * SIDE_GAP, y: tc.y };
        var c;
        api.lock();
        api.say("GIRATINA split in two! DOUBLE SHADOW CLAW!");
        run([
            [function () { api.pose([["wings", 350]]); }, 350],
            [function () {
                c = clone(start.x, start.y, api.dir());
                c.classList.add("splitting");
                api.face(api.dirFor(mine.x - start.x, mine.y - start.y));
                c.face(api.dirFor(theirs.x - start.x, theirs.y - start.y));
                c.flapping();
                placeAt(G(), mine.x, mine.y, DASH_MS);
                placeAt(c, theirs.x, theirs.y, DASH_MS);
            }, DASH_MS + 80],
            [function () {
                var me = bodyCenter(), them = bodyCenter(c);
                api.face(api.dirFor(tc.x - me.x, tc.y - me.y));
                c.face(api.dirFor(tc.x - them.x, tc.y - them.y));
                api.pose(api.SLASH_STEPS);
                cloneSlash(c);
            }, api.SLASH_STEPS[0][1]],
            [function () {
                xSlash(tc.x, tc.y);
                hit(sticker, bodyCenter(), SPECIAL_ODDS);
            }, 500],
            [function () {
                var me = bodyCenter();
                c.face(api.dirFor(me.x - bodyCenter(c).x, me.y - bodyCenter(c).y));
                c.flapping();
                c.classList.add("merging");
                placeAt(c, me.x, me.y, 500);
            }, 520],
            [function () {
                c.kill();
                G().style.transition = "";
                api.unlock();
            }, 0]
        ]);
    }

    /* ---------- Shadow Force + split ---------- */
    function combo(sticker) {
        var sp = api.sprite();
        var p1, pa, pb, c, sunk, tc, a, b;
        api.lock();
        api.say("GIRATINA used SHADOW FORCE... from both sides!");
        run([
            [function () {
                var s = bodyCenter();
                p1 = portal(s.x, s.y);
                api.pose([["charge", 600]]);
            }, 600],
            [function () { sunk = sink(sp); }, 500],
            [function () { p1.close(); }, HIDE_MS],
            [function () {
                tc = targetPoint(sticker);
                placeAt(G(), tc.x - SIDE_GAP, tc.y);
                a = bodyCenter();
                c = clone(tc.x + SIDE_GAP, tc.y, 6);
                c.sprite.style.opacity = "0";
                b = bodyCenter(c);
                api.face(api.dirFor(tc.x - a.x, tc.y - a.y));
                c.face(api.dirFor(tc.x - b.x, tc.y - b.y));
                pa = portal(a.x, a.y);
                pb = portal(b.x, b.y);
            }, 300],
            [function () {
                reappear(sp, sunk);
                c.sprite.style.opacity = "";
                emerge(c.sprite);
            }, 400],
            [function () {
                api.pose(api.SLASH_STEPS);
                cloneSlash(c);
            }, api.SLASH_STEPS[0][1]],
            [function () {
                xSlash(tc.x, tc.y);
                hit(sticker, a, COMBO_ODDS);
            }, 900],
            [function () { sink(c.sprite); }, 500],
            [function () {
                c.kill();
                pa.close();
                pb.close();
                G().style.transition = "";
                api.unlock();
            }, 0]
        ]);
    }

    /* ---------- Distortion World ---------- */
    function distort() {
        if (!api.isFree()) return false;
        var root = document.documentElement;
        api.lock();
        api.face(0);
        api.pose([["wings", DISTORT_MS]]);
        api.say("The desktop was dragged into the DISTORTION WORLD!");
        var veil = document.createElement("div");
        veil.className = "gira-distort-veil";
        document.body.appendChild(veil);
        root.classList.add("gira-distort");
        setTimeout(function () {
            root.classList.remove("gira-distort");
            veil.remove();
            api.unlock();
        }, DISTORT_MS);
        return true;
    }

    /* ---------- Entry points ---------- */
    var MOVES = { force: shadowForce, split: splitStrike, combo: combo };

    function pick() {
        var r = Math.random(), acc = 0;
        for (var i = 0; i < PICK.length; i++) {
            acc += PICK[i][1];
            if (r < acc) return PICK[i][0];
        }
        return PICK[0][0];
    }

    window.giratinaSpecial = function (name, sticker) {
        if (!api || !api.isFree()) return false;
        if (!sticker) {
            var list = api.stickers();
            sticker = list.length ? list[Math.floor(Math.random() * list.length)] : null;
        }
        (MOVES[name] || MOVES[pick()])(sticker);
        return true;
    };

    window.giratinaDistort = distort;

    document.addEventListener("DOMContentLoaded", function () {
        api = window.giratinaAPI;
    });
})();
