/* ============================================================
   ENEMY CORE — shared body for animated desktop enemies
============================================================ */
(function () {
    var LIFETIME = 45000;
    var GRAB_HOLD_MS = 900;
    var sprites = {};

    window.ENEMY_TYPES = [];  // { key, label, spawn(at, temporary) } — filled by each enemy file

    function rand(min, max) {
        return min + Math.random() * (max - min);
    }

    function board() {
        return document.getElementById("Sticker-Board");
    }

    function toBoard(pt) {
        var r = board().getBoundingClientRect();
        return { x: pt.x - r.left, y: pt.y - r.top };
    }

    function charCenter(api) {
        return api.bodyCenter ? api.bodyCenter() : CharStickers.center(api.el().getBoundingClientRect());
    }

    /* ---------- Chars it can fight ---------- */
    function targets() {
        return [["GIRATINA", window.giratinaAPI], ["GRIMM", window.grimmAPI], ["STORM", window.stormAPI], ["HELA", window.helaAPI]]
            .filter(function (t) { return t[1] && t[1].el() && !t[1].el().hidden && t[1].on(); })
            .map(function (t) { return { name: t[0], api: t[1], c: charCenter(t[1]) }; });
    }

    function updateCount() {
        if (typeof updateStickerCount === "function") updateStickerCount();
    }

    /* ---------- One enemy ----------
       def: { name, cls, atlas, fx, box: [w, h], scale (optional, default 2x), think: [min, max] ms, walkSpeed, walkMax, melee: [x, y],
              enter(E) -> entrance anim, leave(E, done) (optional, else entrance reversed),
              act(E, nearest), hurt(E, kind, dx, dy, who), drag: { hold, drop(E) } } */
    function create(def, at, temporary) {
        if (!def.atlas || !window.CharSprite || !board()) return null;
        if (!sprites[def.cls]) sprites[def.cls] = {
            S: CharSprite(def.atlas, { fxClass: "enemy-fx", spriteClass: "enemy-sprite" }),
            FX: def.fx && CharSprite({ src: def.fx.src.main, anims: def.fx.anims, frames: def.fx.frames }, { fxClass: "enemy-fx", spriteClass: "enemy-sprite" })
        };
        var S = sprites[def.cls].S, FXS = sprites[def.cls].FX;
        var b = board();
        var W = def.box[0], H = def.box[1];

        var el = document.createElement("div");
        el.className = "Sticker Enemy enemy " + def.cls;
        el.style.width = W + "px";
        el.style.height = H + "px";
        if (temporary) el.dataset.temporary = "true";
        var body = document.createElement("div");
        body.className = "enemy-body";
        if (def.scale) body.style.transform = "scale(" + def.scale + ")";
        var sprite = document.createElement("div");
        sprite.className = "enemy-sprite";
        sprite.style.backgroundImage = "url('" + def.atlas.src.main + "')";
        body.appendChild(sprite);
        var del = document.createElement("button");
        del.className = "enemy-del";
        del.textContent = "×";
        del.title = "Remove";
        el.appendChild(body);
        el.appendChild(del);
        b.appendChild(el);
        var shadow = window.CharGFX && CharGFX.on(el, def.shadow || "shadow", W / 2, H - 4, { loop: true });
        if (shadow) el.insertBefore(shadow, body);

        var st = { busy: true, dead: false, gen: 0, face: Math.random() < 0.5 ? -1 : 1, stop: null };
        var E = { el: el, body: body, sprite: sprite, board: b, st: st, def: def, rand: rand, toBoard: toBoard, charCenter: charCenter };

        E.alive = function () {
            return el.isConnected && !st.dead;
        };

        // setTimeout that is dropped if the enemy gets hit, grabbed or dies in the meantime
        E.later = function (fn, ms) {
            var gen = st.gen;
            return setTimeout(function () {
                if (E.alive() && gen === st.gen) fn();
            }, ms);
        };

        E.play = function (name, opts) {
            opts = opts || {};
            if (!opts.face) opts.face = st.face;
            var gen = st.gen, done = opts.done;
            if (done) opts.done = function () { if (E.alive() && gen === st.gen) done(); };
            if (st.stop) st.stop();
            st.stop = S.animate(sprite, name, opts);
        };

        E.free = function () {
            st.busy = false;
            E.play("idle");
        };

        E.feet = function () {
            return { x: el.offsetLeft + W / 2, y: el.offsetTop + H };
        };

        E.setFeet = function (x, y, ms, ease) {
            var left = Math.max(0, Math.min(b.clientWidth - W, x - W / 2));
            var top = Math.max(0, Math.min(b.clientHeight - H, y - H));
            el.style.transition = ms ? "left " + ms + "ms " + (ease || "linear") + ", top " + ms + "ms " + (ease || "linear") : "none";
            el.style.left = left + "px";
            el.style.top = top + "px";
            el.dataset.px = (left / window.innerWidth) * 100;
            el.dataset.py = (top / window.innerHeight) * 100;
        };

        E.freeze = function () {
            var f = E.feet();
            E.setFeet(f.x, f.y, 0);
        };

        E.bodyCenter = function () {
            var r = el.getBoundingClientRect();
            return { x: r.left + W / 2, y: r.top + H * 0.5 };
        };

        E.nearest = function () {
            var me = E.bodyCenter();
            var best = null, bestD = Infinity;
            targets().forEach(function (t) {
                var d = Math.hypot(t.c.x - me.x, t.c.y - me.y);
                if (d < bestD) { best = t; bestD = d; }
            });
            return best && { t: best, d: bestD, dx: best.c.x - me.x, dy: best.c.y - me.y };
        };

        E.inMelee = function (t, reach) {
            var me = E.bodyCenter(), c = charCenter(t.api);
            return Math.abs(c.x - me.x) < (reach || def.melee[0]) && Math.abs(c.y - me.y) < def.melee[1];
        };

        // The char flinches; grab: true holds Hela in her grabbed pose
        E.flinch = function (t, move, grab) {
            var api = t.api;
            if (t.name === "GIRATINA") {
                if (typeof giratinaStartle === "function") giratinaStartle();
            } else if (api.isFree()) {
                api.lock();
                if (grab && t.name === "HELA") {
                    api.play("grabbed");
                    setTimeout(api.unlock, GRAB_HOLD_MS);
                } else api.play(t.name === "GRIMM" ? "evade" : "hit", { done: api.unlock });
            }
            E.gfxClient(def.spark || "hit", charCenter(api));
            CharStickers.say("The " + def.name + "'s " + move + " hit " + t.name + "!");
        };

        // Shared effects (char-gfx.js): at a board point, at a screen point, or riding on the enemy
        E.gfx = function (name, x, y, opts) {
            return window.CharGFX ? CharGFX.at(name, x, y, opts) : null;
        };
        E.gfxClient = function (name, pt, opts) {
            return window.CharGFX ? CharGFX.atClient(name, pt, opts) : null;
        };
        E.gfxOn = function (name, x, y, opts) {
            return window.CharGFX ? CharGFX.on(el, name, x, y, opts) : null;
        };

        // Speech bubble over its head for a moment
        E.bubble = function (name) {
            var bub = E.gfxOn(name, W / 2, -6, { loop: name !== "alert" });
            if (bub && name !== "alert") setTimeout(bub.kill, 1200);
        };

        E.fx = function (name, x, y, opts) {
            opts = opts || {};
            if (!opts.face) opts.face = st.face;
            var f = FXS.fx(b, name, x, y, opts);
            if (def.scale) f.style.transform = "scale(" + def.scale + ")";
            return f;
        };

        // Fly an effect from -> char, then call land(point) where it arrives
        E.shoot = function (name, from, t, ms, land, opts) {
            var p = E.fx(name, from.x, from.y, Object.assign({ loop: true }, opts));
            var c = toBoard(charCenter(t.api));
            requestAnimationFrame(function () {
                p.style.transition = "left " + ms + "ms linear, top " + ms + "ms ease-in";
                p.style.left = c.x + "px";
                p.style.top = c.y + "px";
            });
            setTimeout(function () {
                p.kill();
                land(c);
            }, ms);
            return p;
        };

        E.walkTo = function (x, y) {
            var f = E.feet();
            var dx = x - f.x, dy = y - f.y, d = Math.hypot(dx, dy);
            if (d < 20) return E.free();
            if (d > def.walkMax) { dx *= def.walkMax / d; dy *= def.walkMax / d; d = def.walkMax; }
            st.face = dx < 0 ? -1 : 1;
            var ms = d / def.walkSpeed * 1000;
            E.play("walk");
            E.setFeet(f.x + dx, f.y + dy, ms);
            E.later(E.free, ms);
        };

        E.wander = function () {
            var f = E.feet();
            E.walkTo(f.x + rand(-260, 260), f.y + rand(-120, 120));
        };

        E.approach = function (t, gap) {
            var c = toBoard(t.c), f = E.feet();
            var side = f.x < c.x ? -1 : 1;
            E.walkTo(c.x + side * (gap || 120), c.y + 60);
        };

        // Remove for good: fade out (or straight away) and update the count
        E.remove = function (fadeMs) {
            st.dead = true;
            el.classList.remove("Sticker");
            if (!fadeMs) {
                el.remove();
                return updateCount();
            }
            el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fadeMs, fill: "forwards" }).onfinish = function () {
                el.remove();
                updateCount();
            };
        };

        function think() {
            if (!el.isConnected || st.dead) return;
            if (!st.busy && !document.hidden) {
                st.busy = true;
                var n = E.nearest();
                if (n) st.face = n.dx < 0 ? -1 : 1;
                if (!!n !== !!st.aggro) E.bubble(n ? "alert" : "huh");
                st.aggro = !!n;
                if (n) def.act(E, n);
                else if (Math.random() < 0.5) E.wander();
                else E.free();
            }
            setTimeout(think, rand(def.think[0], def.think[1]));
        }

        /* ---------- Getting hit ---------- */
        el.onCharHit = function (kind, dx, dy, move) {
            if (st.dead) return;
            st.gen++;
            st.busy = true;
            E.freeze();
            def.hurt(E, kind, dx, dy, move || "The attack");
        };

        /* ---------- Drag / remove ---------- */
        el.addEventListener("mouseenter", function () { del.style.display = "block"; });
        el.addEventListener("mouseleave", function () { del.style.display = "none"; });
        del.addEventListener("click", function (e) {
            e.stopPropagation();
            E.remove();
        });
        el.addEventListener("pointerdown", function (e) {
            if (e.target === del || st.dead) return;
            e.preventDefault();
            st.gen++;
            st.busy = true;
            E.freeze();
            E.play(def.drag.hold);
            var sx = e.clientX, sy = e.clientY, f0 = E.feet();
            function mv(ev) {
                E.setFeet(f0.x + ev.clientX - sx, f0.y + ev.clientY - sy, 0);
            }
            function up() {
                document.removeEventListener("pointermove", mv);
                document.removeEventListener("pointerup", up);
                document.removeEventListener("pointercancel", up);
                if (E.alive()) def.drag.drop(E);
            }
            document.addEventListener("pointermove", mv);
            document.addEventListener("pointerup", up);
            document.addEventListener("pointercancel", up);
        });

        /* ---------- Spawn ---------- */
        at = at || { x: rand(W, b.clientWidth - W), y: rand(b.clientHeight * 0.45, b.clientHeight * 0.9) };
        E.setFeet(at.x, at.y, 0);
        var entrance = def.enter(E);
        setTimeout(think, rand(def.think[0], def.think[1]) + 1200);
        if (temporary) setTimeout(function () {
            if (!E.alive()) return;
            E.freeze();
            st.dead = true;
            el.classList.remove("Sticker");
            if (st.stop) st.stop();
            var gone = function () {
                el.remove();
                updateCount();
            };
            if (def.leave) def.leave(E, gone);
            else S.animate(sprite, entrance, { reverse: true, face: st.face, done: gone });
        }, LIFETIME);
        updateCount();
        return el;
    }

    window.EnemyCore = { create: create, rand: rand };
})();
