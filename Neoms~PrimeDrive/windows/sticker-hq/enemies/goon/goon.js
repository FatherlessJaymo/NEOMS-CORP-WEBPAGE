/* ============================================================
   SYMBIOTE GOON — animated enemy (Marvel Cosmic Invasion sprites)
============================================================ */
(function () {
    var BOX_W = 150, BOX_H = 160;   // hit box at 2x, feet at bottom centre
    var THINK_MS = [1100, 2400];
    var WALK_SPEED = 90;            // px per second
    var WALK_MAX = 280;             // px per walk
    var MELEE_X = 170, MELEE_Y = 100;
    var LASH_X = 300;               // tendril lash reaches further than a swipe
    var GRAB_HOLD_MS = 900;
    var THROW_RANGE = 650;
    var JUMP_RANGE = 450;
    var GOO_MS = 600;
    var KNOCK_DIST = [140, 260];
    var KNOCK_MS = 500;
    var LIFETIME = 45000;

    var S, FXS;

    function rand(min, max) {
        return min + Math.random() * (max - min);
    }

    function sprites() {
        if (S) return;
        S = CharSprite(GOON_ATLAS, { fxClass: "goon-fx", spriteClass: "goon-sprite" });
        FXS = CharSprite({ src: GOON_FX.src.main, anims: GOON_FX.anims, frames: GOON_FX.frames }, { fxClass: "goon-fx", spriteClass: "goon-sprite" });
    }

    function board() {
        return document.getElementById("Sticker-Board");
    }

    function toBoard(pt) {
        var r = board().getBoundingClientRect();
        return { x: pt.x - r.left, y: pt.y - r.top };
    }

    /* ---------- Chars it can fight ---------- */
    function targets() {
        return [["GIRATINA", window.giratinaAPI], ["GRIMM", window.grimmAPI], ["STORM", window.stormAPI], ["HELA", window.helaAPI]]
            .filter(function (t) { return t[1] && t[1].el() && !t[1].el().hidden && t[1].on(); })
            .map(function (t) {
                var api = t[1];
                var c = api.bodyCenter ? api.bodyCenter() : CharStickers.center(api.el().getBoundingClientRect());
                return { name: t[0], api: api, c: c };
            });
    }

    function flinch(t, move) {
        var api = t.api;
        if (t.name === "GIRATINA") {
            if (typeof giratinaStartle === "function") giratinaStartle();
        } else if (api.isFree()) {
            api.lock();
            if (t.name === "HELA" && move === "tendrils") {
                api.play("grabbed");
                setTimeout(api.unlock, GRAB_HOLD_MS);
            } else api.play(t.name === "GRIMM" ? "evade" : "hit", { done: api.unlock });
        }
        CharStickers.say("The Symbiote Goon's " + move + " hit " + t.name + "!");
    }

    /* ---------- One goon ---------- */
    window.spawnGoon = function (at, temporary) {
        if (!window.GOON_ATLAS || !window.CharSprite || !board()) return null;
        sprites();
        var b = board();
        var el = document.createElement("div");
        el.className = "Sticker Enemy Goon";
        if (temporary) el.dataset.temporary = "true";
        var body = document.createElement("div");
        body.className = "goon-body";
        var sprite = document.createElement("div");
        sprite.className = "goon-sprite";
        sprite.style.backgroundImage = "url('" + GOON_ATLAS.src.main + "')";
        body.appendChild(sprite);
        var del = document.createElement("button");
        del.className = "goon-del";
        del.textContent = "×";
        del.title = "Remove";
        el.appendChild(body);
        el.appendChild(del);
        b.appendChild(el);

        var st = { busy: true, dead: false, gen: 0, face: Math.random() < 0.5 ? -1 : 1, stop: null, timer: null };

        function alive() {
            return el.isConnected && !st.dead;
        }

        // setTimeout that is dropped if the goon gets hit or dies in the meantime
        function later(fn, ms) {
            var gen = st.gen;
            return setTimeout(function () {
                if (alive() && gen === st.gen) fn();
            }, ms);
        }

        function play(name, opts) {
            opts = opts || {};
            if (!opts.face) opts.face = st.face;
            var gen = st.gen, done = opts.done;
            if (done) opts.done = function () { if (alive() && gen === st.gen) done(); };
            if (st.stop) st.stop();
            st.stop = S.animate(sprite, name, opts);
        }

        function free() {
            st.busy = false;
            play("idle");
        }

        function feet() {
            return { x: el.offsetLeft + BOX_W / 2, y: el.offsetTop + BOX_H };
        }

        function setFeet(x, y, ms, ease) {
            var left = Math.max(0, Math.min(b.clientWidth - BOX_W, x - BOX_W / 2));
            var top = Math.max(0, Math.min(b.clientHeight - BOX_H, y - BOX_H));
            el.style.transition = ms ? "left " + ms + "ms " + (ease || "linear") + ", top " + ms + "ms " + (ease || "linear") : "none";
            el.style.left = left + "px";
            el.style.top = top + "px";
            el.dataset.px = (left / window.innerWidth) * 100;
            el.dataset.py = (top / window.innerHeight) * 100;
        }

        function freeze() {
            setFeet(feet().x, feet().y, 0);
        }

        function bodyCenter() {
            var r = el.getBoundingClientRect();
            return { x: r.left + BOX_W / 2, y: r.top + BOX_H * 0.5 };
        }

        function nearest() {
            var me = bodyCenter();
            var best = null, bestD = Infinity;
            targets().forEach(function (t) {
                var d = Math.hypot(t.c.x - me.x, t.c.y - me.y);
                if (d < bestD) { best = t; bestD = d; }
            });
            return best && { t: best, d: bestD, dx: best.c.x - me.x, dy: best.c.y - me.y };
        }

        function inMelee(t, reach) {
            var me = bodyCenter(), c = t.api.bodyCenter ? t.api.bodyCenter() : CharStickers.center(t.api.el().getBoundingClientRect());
            return Math.abs(c.x - me.x) < (reach || MELEE_X) && Math.abs(c.y - me.y) < MELEE_Y;
        }

        /* ---------- Moves ---------- */
        function walkTo(x, y) {
            var f = feet();
            var dx = x - f.x, dy = y - f.y, d = Math.hypot(dx, dy);
            if (d < 20) return free();
            if (d > WALK_MAX) { dx *= WALK_MAX / d; dy *= WALK_MAX / d; d = WALK_MAX; }
            st.face = dx < 0 ? -1 : 1;
            var ms = d / WALK_SPEED * 1000;
            play("walk");
            setFeet(f.x + dx, f.y + dy, ms);
            later(free, ms);
        }

        function wander() {
            var f = feet();
            walkTo(f.x + rand(-260, 260), f.y + rand(-120, 120));
        }

        function approach(t) {
            var c = toBoard(t.c), f = feet();
            var side = f.x < c.x ? -1 : 1;
            walkTo(c.x + side * 120, c.y + 60);
        }

        function swipe(t) {
            play("swipe", { done: free });
            later(function () { if (inMelee(t)) flinch(t, "claw"); }, 250);
        }

        function grab(t) {
            play("grabstart", { done: function () {
                if (inMelee(t)) flinch(t, "tendrils");
                play("grab");
                later(function () { play(Math.random() < 0.5 ? "grabthrow" : "grabend", { done: free }); }, 450);
            } });
        }

        function lash(t) {
            play("lash", { done: free });
            later(function () { if (inMelee(t, LASH_X)) flinch(t, "tendril lash"); }, 400);
        }

        function throwGoo(t) {
            play("throw", { done: free });
            later(function () {
                var me = toBoard(bodyCenter());
                var from = { x: me.x + st.face * 60, y: me.y - 10 };
                var goo = FXS.fx(b, "goo", from.x, from.y, { loop: true, face: st.face });
                var c = toBoard(t.api.bodyCenter ? t.api.bodyCenter() : CharStickers.center(t.api.el().getBoundingClientRect()));
                requestAnimationFrame(function () {
                    goo.style.transition = "left " + GOO_MS + "ms linear, top " + GOO_MS + "ms ease-in";
                    goo.style.left = c.x + "px";
                    goo.style.top = c.y + "px";
                });
                setTimeout(function () {
                    goo.kill();
                    FXS.fx(b, "splat", c.x, c.y);
                    flinch(t, "goo");
                }, GOO_MS);
            }, 430);
        }

        function jumpAt(t) {
            var c = toBoard(t.c), f = feet();
            var side = f.x < c.x ? -1 : 1;
            play("jumpstart", { done: function () {
                play("jump");
                setFeet(c.x + side * 90, c.y + 60, 520, "ease-out");
                body.animate([{ translate: "0 0" }, { translate: "0 -110px", offset: 0.45 }, { translate: "0 0" }], { duration: 520 });
                later(function () {
                    play("jumpland", { done: free });
                    if (inMelee(t)) flinch(t, "pounce");
                }, 520);
            } });
        }

        function act() {
            var n = nearest();
            if (!n) return Math.random() < 0.5 ? wander() : free();
            st.face = n.dx < 0 ? -1 : 1;
            if (inMelee(n.t)) {
                var m = Math.random();
                return m < 0.45 ? swipe(n.t) : m < 0.75 ? grab(n.t) : lash(n.t);
            }
            var r = Math.random();
            if (inMelee(n.t, LASH_X) && r < 0.5) return lash(n.t);
            if (n.d < THROW_RANGE && r < 0.35) return throwGoo(n.t);
            if (n.d < JUMP_RANGE && r < 0.55) return jumpAt(n.t);
            approach(n.t);
        }

        function think() {
            if (!el.isConnected || st.dead) return;
            if (!st.busy && !document.hidden) {
                st.busy = true;
                act();
            }
            st.timer = setTimeout(think, rand(THINK_MS[0], THINK_MS[1]));
        }

        /* ---------- Getting hit ---------- */
        el.onCharHit = function (kind, dx, dy, move) {
            if (st.dead) return;
            st.gen++;
            st.busy = true;
            freeze();
            var who = move || "The attack";
            if (kind === "slice") {
                st.dead = true;
                el.classList.remove("Sticker");
                st.face = dx > 0 ? -1 : 1;
                play("kd", { done: function () { play("down"); } });
                setTimeout(function () {
                    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: "forwards" }).onfinish = function () {
                        el.remove();
                        if (typeof updateStickerCount === "function") updateStickerCount();
                    };
                }, 1100);
                CharStickers.say(who + " defeated the Symbiote Goon!");
                return;
            }
            if (kind === "knock") {
                var len = Math.hypot(dx, dy) || 1, dist = rand(KNOCK_DIST[0], KNOCK_DIST[1]);
                var f = feet();
                st.face = dx > 0 ? -1 : 1;
                setFeet(f.x + dx / len * dist, f.y + dy / len * dist * 0.5, KNOCK_MS, "cubic-bezier(.2,.8,.3,1)");
                play("kd", { done: function () {
                    play("kdfall", { done: function () {
                        play("bounce", { done: function () {
                            play("getup", { done: free });
                        } });
                    } });
                } });
                CharStickers.say(who + " knocked the Symbiote Goon down!");
                return;
            }
            play("hit", { done: free });
            CharStickers.say(who + " barely fazed the Symbiote Goon!");
        };

        /* ---------- Drag / remove ---------- */
        el.addEventListener("mouseenter", function () { del.style.display = "block"; });
        el.addEventListener("mouseleave", function () { del.style.display = "none"; });
        del.addEventListener("click", function (e) {
            e.stopPropagation();
            st.dead = true;
            el.remove();
            if (typeof updateStickerCount === "function") updateStickerCount();
        });
        el.addEventListener("pointerdown", function (e) {
            if (e.target === del || st.dead) return;
            e.preventDefault();
            st.gen++;
            st.busy = true;
            freeze();
            play("grabbed");
            var sx = e.clientX, sy = e.clientY, f0 = feet();
            function mv(ev) {
                setFeet(f0.x + ev.clientX - sx, f0.y + ev.clientY - sy, 0);
            }
            function up() {
                document.removeEventListener("pointermove", mv);
                document.removeEventListener("pointerup", up);
                document.removeEventListener("pointercancel", up);
                if (!alive()) return;
                play("fall");
                later(function () { play("land", { done: free }); }, 250);
            }
            document.addEventListener("pointermove", mv);
            document.addEventListener("pointerup", up);
            document.addEventListener("pointercancel", up);
        });

        /* ---------- Spawn ---------- */
        at = at || { x: rand(BOX_W, b.clientWidth - BOX_W), y: rand(b.clientHeight * 0.45, b.clientHeight * 0.9) };
        setFeet(at.x, at.y, 0);
        var entrance = Math.random() < 0.5 ? "spawn" : "jarspawn";
        play(entrance, { done: free });
        st.timer = setTimeout(think, rand(THINK_MS[0], THINK_MS[1]) + 1200);
        if (temporary) setTimeout(function () {
            if (!alive()) return;
            st.dead = true;
            el.classList.remove("Sticker");
            freeze();
            if (st.stop) st.stop();
            S.animate(sprite, entrance, { reverse: true, face: st.face, done: function () {
                el.remove();
                if (typeof updateStickerCount === "function") updateStickerCount();
            } });
        }, LIFETIME);
        if (typeof updateStickerCount === "function") updateStickerCount();
        return el;
    };
})();
