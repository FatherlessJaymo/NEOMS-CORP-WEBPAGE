/* ============================================================
   SYMBIOTE GOON — animated enemy (Marvel Cosmic Invasion sprites)
============================================================ */
(function () {
    var LASH_X = 300;               // tendril lash reaches further than a swipe
    var THROW_RANGE = 650;
    var JUMP_RANGE = 450;
    var GOO_MS = 600;
    var KNOCK_DIST = [140, 260];
    var KNOCK_MS = 500;

    function swipe(E, t) {
        E.play("swipe", { done: E.free });
        E.later(function () { if (E.inMelee(t)) E.flinch(t, "claw"); }, 250);
    }

    function grab(E, t) {
        E.play("grabstart", { done: function () {
            if (E.inMelee(t)) E.flinch(t, "tendrils", true);
            E.play("grab");
            E.later(function () { E.play(Math.random() < 0.5 ? "grabthrow" : "grabend", { done: E.free }); }, 450);
        } });
    }

    function lash(E, t) {
        E.play("lash", { done: E.free });
        E.later(function () { if (E.inMelee(t, LASH_X)) E.flinch(t, "tendril lash"); }, 400);
    }

    function throwGoo(E, t) {
        E.play("throw", { done: E.free });
        E.later(function () {
            var me = E.toBoard(E.bodyCenter());
            E.shoot("goo", { x: me.x + E.st.face * 60, y: me.y - 10 }, t, GOO_MS, function (c) {
                E.fx("splat", c.x, c.y);
                E.flinch(t, "goo");
            });
        }, 430);
    }

    function jumpAt(E, t) {
        var c = E.toBoard(t.c), f = E.feet();
        var side = f.x < c.x ? -1 : 1;
        E.play("jumpstart", { done: function () {
            E.gfx("jumpdust", f.x, f.y);
            E.play("jump");
            E.setFeet(c.x + side * 90, c.y + 60, 520, "ease-out");
            E.body.animate([{ translate: "0 0" }, { translate: "0 -110px", offset: 0.45 }, { translate: "0 0" }], { duration: 520 });
            E.later(function () {
                E.gfx("landdust", E.feet().x, E.feet().y);
                E.play("jumpland", { done: E.free });
                if (E.inMelee(t)) E.flinch(t, "pounce");
            }, 520);
        } });
    }

    var GOON = {
        name: "Symbiote Goon",
        cls: "Goon",
        atlas: window.GOON_ATLAS,
        fx: window.GOON_FX,
        box: [150, 160],
        think: [1100, 2400],
        walkSpeed: 90,
        walkMax: 280,
        melee: [170, 100],
        spark: "focus",

        enter: function (E) {
            var entrance = Math.random() < 0.5 ? "spawn" : "jarspawn";
            E.play(entrance, { done: E.free });
            return entrance;
        },

        act: function (E, n) {
            if (E.inMelee(n.t)) {
                var m = Math.random();
                return m < 0.45 ? swipe(E, n.t) : m < 0.75 ? grab(E, n.t) : lash(E, n.t);
            }
            var r = Math.random();
            if (E.inMelee(n.t, LASH_X) && r < 0.5) return lash(E, n.t);
            if (n.d < THROW_RANGE && r < 0.35) return throwGoo(E, n.t);
            if (n.d < JUMP_RANGE && r < 0.55) return jumpAt(E, n.t);
            E.approach(n.t);
        },

        hurt: function (E, kind, dx, dy, who) {
            if (E.st.stars) E.st.stars.kill();
            E.st.stars = null;
            if (kind === "slice") {
                E.st.dead = true;
                E.el.classList.remove("Sticker");
                E.st.face = dx > 0 ? -1 : 1;
                var c = E.toBoard(E.bodyCenter());
                E.gfx("goo", c.x, c.y);
                E.gfx("goochunks", c.x, c.y - 20);
                E.play("kd", { done: function () { E.play("down"); } });
                setTimeout(function () { E.remove(500); }, 1100);
                CharStickers.say(who + " defeated the Symbiote Goon!");
                return;
            }
            if (kind === "knock") {
                var len = Math.hypot(dx, dy) || 1, dist = E.rand(KNOCK_DIST[0], KNOCK_DIST[1]);
                var f = E.feet();
                E.st.face = dx > 0 ? -1 : 1;
                E.setFeet(f.x + dx / len * dist, f.y + dy / len * dist * 0.5, KNOCK_MS, "cubic-bezier(.2,.8,.3,1)");
                E.play("kd", { done: function () {
                    E.play("kdfall", { done: function () {
                        E.gfx("landdust", E.feet().x, E.feet().y);
                        E.st.stars = E.gfxOn("stagger", E.el.offsetWidth / 2, E.el.offsetHeight - 60, { loop: true });
                        E.play("bounce", { done: function () {
                            E.play("getup", { done: function () {
                                if (E.st.stars) E.st.stars.kill();
                                E.st.stars = null;
                                E.free();
                            } });
                        } });
                    } });
                } });
                CharStickers.say(who + " knocked the Symbiote Goon down!");
                return;
            }
            E.play("hit", { done: E.free });
            CharStickers.say(who + " barely fazed the Symbiote Goon!");
        },

        drag: {
            hold: "grabbed",
            drop: function (E) {
                if (E.st.stars) E.st.stars.kill();
                E.st.stars = null;
                E.play("fall");
                E.later(function () {
                    E.gfx("landdust", E.feet().x, E.feet().y);
                    E.play("land", { done: E.free });
                }, 250);
            }
        }
    };

    window.spawnGoon = function (at, temporary) {
        return EnemyCore.create(GOON, at, temporary);
    };
    ENEMY_TYPES.push({ key: "goon", label: "GOON", spawn: window.spawnGoon });
})();
