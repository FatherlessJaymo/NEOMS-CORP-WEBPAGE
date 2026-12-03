/* ============================================================
   SENTINEL MK2 — armoured enemy (Marvel Cosmic Invasion sprites)
============================================================ */
(function () {
    var SCALE = 1.5;
    var BOX_H = 250;
    var HP = 6;
    var DAMAGE = { shake: 1, knock: 2, slice: 4 };
    var DAMAGED_HP = 3;               // smokes and sparks at or below this
    var SMOKE_SCALE = [3, 4.5];       // the smoke puffs are tiny vent puffs, blown up to fit the robot
    var SWIPE_X = 230;
    var LASER_RANGE = 800;
    var LASER_SHOTS = [1700, 2450];   // ms into the 59-frame laser, when the eye fires
    var ORB_MS = 450;
    var MISSILES = 3;
    var MISSILE_MS = 700;
    var TRAP_MS = 6000;
    var TRAP_REACH = 80;
    var KNOCK_DIST = 70;              // too heavy to fly far

    function eye(E) {
        var me = E.toBoard(E.bodyCenter());
        return { x: me.x + E.st.face * 30, y: me.y - BOX_H * 0.32 };
    }

    function punch(E, t) {
        E.play("punch", { done: E.free });
        E.later(function () { if (E.inMelee(t)) E.flinch(t, "punch"); }, 300);
    }

    function swipe(E, t) {
        E.play("swipe", { done: E.free });
        E.later(function () { if (E.inMelee(t, SWIPE_X)) E.flinch(t, "swipe"); }, 260);
    }

    function grab(E, t) {
        E.play("grabstart", { done: function () {
            var caught = E.inMelee(t);
            if (caught) E.flinch(t, "grab", true);
            E.play("grab");
            E.later(function () {
                E.play("grabtrans", { done: function () {
                    if (!caught || Math.random() < 0.4) return E.play("grabend", { done: E.free });
                    E.play("grabthrow", { done: E.free });
                    E.later(function () {
                        var c = E.toBoard(E.charCenter(t.api));
                        E.fx("blast", c.x, c.y);
                        E.flinch(t, "throw");
                    }, 450);
                } });
            }, 500);
        } });
    }

    function laser(E, t) {
        E.play("laser", { done: E.free });
        E.later(function () { var e = eye(E); E.gfx("chargeblue", e.x, e.y); }, 600);
        LASER_SHOTS.forEach(function (ms) {
            E.later(function () {
                E.shoot("orb", eye(E), t, ORB_MS, function (c) {
                    E.fx("zap", c.x, c.y);
                    E.flinch(t, "eye laser");
                });
            }, ms);
        });
    }

    function missiles(E, t) {
        var e0 = eye(E);
        E.gfx("charge", e0.x, e0.y);
        E.play("charge", { done: function () {
            for (var i = 0; i < MISSILES; i++) {
                E.later(function () {
                    var from = eye(E);
                    from.y += E.rand(-20, 20);
                    var c = E.toBoard(E.charCenter(t.api));
                    var face = c.x >= from.x ? 1 : -1;
                    var m = E.shoot("missile", from, t, MISSILE_MS, function (p) {
                        E.fx("boom", p.x, p.y);
                        E.gfx("boomsmall", p.x + E.rand(-15, 15), p.y + E.rand(-15, 15));
                        E.flinch(t, "missiles");
                    }, { face: face });
                    m.style.rotate = Math.atan2(c.y - from.y, (c.x - from.x) * face) * 180 / Math.PI * face + "deg";
                }, i * 200);
            }
            E.later(E.free, MISSILES * 200 + 200);
        } });
    }

    // Throws a trap under the char; it zaps any char that comes near it before it runs out
    function trap(E, t) {
        E.play("grabtrans", { done: function () { E.play("grabend", { done: E.free }); } });
        E.later(function () {
            var c = E.toBoard(E.charCenter(t.api));
            var tr = E.fx("trap", c.x, c.y + 40, { loop: true });
            var end = Date.now() + TRAP_MS;
            (function check() {
                if (!tr.isConnected) return;
                var hit = null;
                [["GIRATINA", window.giratinaAPI], ["GRIMM", window.grimmAPI], ["STORM", window.stormAPI], ["HELA", window.helaAPI]].forEach(function (x) {
                    if (hit || !x[1] || !x[1].el() || x[1].el().hidden || !x[1].on()) return;
                    var p = E.toBoard(E.charCenter(x[1]));
                    if (Math.hypot(p.x - c.x, p.y - (c.y + 40)) < TRAP_REACH) hit = { name: x[0], api: x[1] };
                });
                if (hit || Date.now() > end) {
                    tr.kill();
                    E.fx("trapend", c.x, c.y + 40);
                    if (hit) {
                        E.fx("zap", c.x, c.y + 40);
                        E.flinch(hit, "trap");
                    }
                    return;
                }
                setTimeout(check, 200);
            })();
        }, 250);
    }

    function damaged(E) {
        if (E.st.smoking) return;
        E.st.smoking = true;
        (function puff() {
            if (!E.el.isConnected) return;
            var f = E.feet();
            var x = f.x + E.rand(-45, 45), y = f.y - E.rand(BOX_H * 0.45, BOX_H * 0.85);
            if (Math.random() < 0.6) {
                // Smoke rises and thins out
                var s = E.gfx(Math.random() < 0.6 ? "fume" : "fumesmall", x, y);
                var k = E.rand(SMOKE_SCALE[0], SMOKE_SCALE[1]);
                if (s) s.animate([
                    { translate: "0 0", scale: k / 2, opacity: 0.85 },
                    { translate: E.rand(-12, 12) + "px -60px", scale: k / 2 * 1.4, opacity: 0 }
                ], { duration: 900, easing: "ease-out", fill: "forwards" });
            } else {
                E.gfx(["zapline", "zap2", "zap3"][Math.floor(Math.random() * 3)], x, y);
            }
            setTimeout(puff, E.rand(250, 550));
        })();
    }

    var SENTINEL = {
        name: "Sentinel",
        cls: "Sentinel",
        atlas: window.SENTINEL_ATLAS,
        fx: window.SENTINEL_FX,
        scale: SCALE,
        box: [190, BOX_H],
        think: [1400, 2800],
        walkSpeed: 60,
        walkMax: 240,
        melee: [190, 130],
        spark: "electric",
        shadow: "shadowbig",

        // Drops in from above and lands with a blast
        enter: function (E) {
            E.st.hp = HP;
            E.play("idle");
            E.body.animate([{ translate: "0 -900px" }, { translate: "0 0" }], { duration: 550, easing: "ease-in" }).onfinish = function () {
                var f = E.feet();
                E.fx("blast", f.x, f.y - 30);
                E.gfx("landdust", f.x, f.y);
                if (E.alive()) E.free();
            };
            return "idle";
        },

        leave: function (E, done) {
            E.fx("blast", E.feet().x, E.feet().y - 30);
            E.body.animate([{ translate: "0 0" }, { translate: "0 -900px" }], { duration: 600, easing: "ease-in", fill: "forwards" }).onfinish = done;
        },

        act: function (E, n) {
            if (E.inMelee(n.t)) {
                var m = Math.random();
                return m < 0.4 ? punch(E, n.t) : m < 0.7 ? swipe(E, n.t) : grab(E, n.t);
            }
            var r = Math.random();
            if (E.inMelee(n.t, SWIPE_X) && r < 0.4) return swipe(E, n.t);
            if (n.d < LASER_RANGE && r < 0.3) return laser(E, n.t);
            if (r < 0.5) return missiles(E, n.t);
            if (r < 0.62) return trap(E, n.t);
            E.approach(n.t, 160);
        },

        hurt: function (E, kind, dx, dy, who) {
            E.st.hp -= DAMAGE[kind] || 1;
            E.el.classList.add("enemy-hurt");
            setTimeout(function () { E.el.classList.remove("enemy-hurt"); }, 160);
            if (E.st.hp <= 0) {
                E.st.dead = true;
                E.el.classList.remove("Sticker");
                E.play("death", { done: function () {} });
                setTimeout(function () {
                    var f = E.feet();
                    E.fx("boom", f.x, f.y - BOX_H * 0.5);
                    E.fx("blast", f.x, f.y - 40);
                    E.gfx("boom", f.x, f.y - BOX_H * 0.45);
                    E.gfx("burn", f.x, f.y);
                    E.remove(300);
                }, 1500);
                CharStickers.say(who + " destroyed the Sentinel!");
                return;
            }
            if (E.st.hp <= DAMAGED_HP) damaged(E);
            if (kind === "knock" || kind === "slice") {
                var len = Math.hypot(dx, dy) || 1, f = E.feet();
                E.setFeet(f.x + dx / len * KNOCK_DIST, f.y, 300, "ease-out");
                CharStickers.say(who + " staggered the Sentinel! (" + E.st.hp + "/" + HP + ")");
            } else {
                CharStickers.say(who + " dented the Sentinel's armour. (" + E.st.hp + "/" + HP + ")");
            }
            E.later(E.free, 350);
        },

        drag: {
            hold: "grab",
            drop: function (E) {
                var f = E.feet();
                E.fx("blast", f.x, f.y - 30);
                E.free();
            }
        }
    };

    window.spawnSentinel = function (at, temporary) {
        return EnemyCore.create(SENTINEL, at, temporary);
    };
    ENEMY_TYPES.push({ key: "sentinel", label: "SENTINEL", spawn: window.spawnSentinel });
})();
