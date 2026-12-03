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
    var DOUBLE_FORCE_ODDS = { slice: 0.35, knock: 0.6 };
    var PICK = [["force", 0.3], ["split", 0.2], ["double-force", 0.1], ["ball", 0.25], ["wind", 0.15]];
    var WIND_RADIUS = 165;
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

    function effectAt(className, x, y) {
        var fx = document.createElement("div");
        fx.className = className;
        fx.style.left = x + "px";
        fx.style.top = y + "px";
        area().appendChild(fx);
        return fx;
    }

    function xSlash(x, y) {
        var fx = effectAt("gira-xslash", x, y);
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
    function doubleShadowForce(sticker) {
        var sp = api.sprite();
        var p1, pa, pb, c, sunk, tc, a, b;
        api.lock();
        api.say("GIRATINA used DOUBLE SHADOW FORCE!");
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
                hit(sticker, a, DOUBLE_FORCE_ODDS);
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

    function shadowBall(enemy, done = api.unlock, cluster) {
        var start = bodyCenter();
        var target = cluster ? cluster.point : targetPoint(enemy);
        var travelMs = Math.max(250, Math.min(700, Math.hypot(target.x - start.x, target.y - start.y)));
        var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
        api.lock();
        api.face(api.dirFor(target.x - start.x, target.y - start.y));
        api.pose([["charge", 450], ["wings", travelMs + 240]]);
        api.say("GIRATINA used SHADOW BALL!");
        run([
            [function () {}, 450],
            [function () {
                if (!cluster && enemy && enemy.isConnected) target = targetPoint(enemy);
                if (reduced) return;
                var orb = effectAt("gira-shadow-ball", start.x, start.y);
                orb.animate([
                    { translate: "0 0" },
                    { translate: (target.x - start.x) + "px " + (target.y - start.y) + "px" }
                ], { duration: travelMs, easing: "ease-in", fill: "forwards" });
                setTimeout(function () { orb.remove(); }, travelMs);
            }, travelMs],
            [function () {
                var impact = effectAt("gira-shadow-impact", target.x, target.y);
                setTimeout(function () { impact.remove(); }, 420);
                var targets = cluster ? cluster.targets : [enemy];
                var radius = cluster ? 75 : 55;
                targets.forEach(function (el) {
                    if (!el || !el.isConnected) return;
                    var position = bodyCenter(el);
                    if (Math.hypot(position.x - target.x, position.y - target.y) <= radius) hit(el, start, SPECIAL_ODDS);
                });
            }, 240],
            [done, 0]
        ]);
    }

    function ominousWind(enemy) {
        var start = bodyCenter();
        var target = targetPoint(enemy);
        api.lock();
        api.face(api.dirFor(target.x - start.x, target.y - start.y));
        api.pose([["coil", 380], ["wings", 720]]);
        api.say("GIRATINA used OMINOUS WIND!");
        setTimeout(function () {
            if (enemy && enemy.isConnected) target = bodyCenter(enemy);
            var gust = effectAt("gira-ominous-wind", target.x, target.y);
            gust.style.setProperty("--wind-diameter", WIND_RADIUS * 2 + "px");
            setTimeout(function () { gust.remove(); }, 720);
            var targets = api.stickers();
            // A hunt may have already claimed its primary target.
            if (enemy && enemy.isConnected && !targets.includes(enemy)) targets.push(enemy);
            targets.forEach(function (nearby) {
                var position = bodyCenter(nearby);
                if (Math.hypot(position.x - target.x, position.y - target.y) <= WIND_RADIUS) {
                    hit(nearby, nearby === enemy ? start : target, { slice: 0.15, knock: 0.7 });
                }
            });
        }, 380);
        setTimeout(api.unlock, 1100);
    }

    function distortionField(target, done = api.unlock) {
        var radius = Math.min(145, area().clientWidth * 0.35, area().clientHeight * 0.35);
        var start = bodyCenter();
        var point = target && target.isConnected ? bodyCenter(target) : start;
        var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
        api.lock();
        api.face(api.dirFor(point.x - start.x, point.y - start.y));
        api.pose([["charge", 400], ["wings", DISTORT_MS]]);
        api.say("GIRATINA opened a DISTORTION FIELD!");
        setTimeout(function () {
            if (target && target.isConnected) point = bodyCenter(target);
            var field = effectAt("gira-distortion-field", point.x, point.y);
            field.style.setProperty("--field-size", radius * 2 + "px");
            var animations = [];
            if (!reduced) {
                var affected = area().querySelectorAll(".desk-icon, #Sticker-Board .Sticker");
                affected.forEach(function (el) {
                    var p = bodyCenter(el);
                    var dx = point.x - p.x, dy = point.y - p.y;
                    if (Math.hypot(dx, dy) > radius) return;
                    var frames = el.classList.contains("Sticker") ? [
                        { translate: "0 0" },
                        { translate: (dx * 0.45) + "px " + (dy * 0.45) + "px", offset: 0.52 },
                        { translate: "0 0" }
                    ] : [
                        { rotate: "0deg" }, { rotate: "-5deg" }, { rotate: "5deg" },
                        { rotate: "-4deg" }, { rotate: "4deg" }, { rotate: "0deg" }
                    ];
                    animations.push(el.animate(frames, { duration: DISTORT_MS, easing: "ease-in-out" }));
                });
            }
            setTimeout(function () {
                animations.forEach(function (animation) { animation.cancel(); });
                field.remove();
                done();
            }, DISTORT_MS);
        }, 400);
    }

    function mirrorRift(enemy, done = api.unlock) {
        var start = bodyCenter();
        var point = targetPoint(enemy);
        api.lock();
        api.face(api.dirFor(point.x - start.x, point.y - start.y));
        api.pose([["coil", 450], ["wings", 950]]);
        api.say("GIRATINA opened a MIRROR RIFT!");
        setTimeout(function () {
            if (enemy && enemy.isConnected) point = targetPoint(enemy);
            var patch = effectAt("gira-distortion-field gira-mirror-rift", point.x, point.y);
            var side = point.x >= start.x ? 1 : -1;
            var copy = clone(point.x + side * SIDE_GAP, point.y, api.dirFor(-side, 0));
            var position = bodyCenter(copy);
            copy.face(api.dirFor(point.x - position.x, point.y - position.y));
            cloneSlash(copy);
            setTimeout(function () {
                xSlash(point.x, point.y);
                if (enemy && enemy.isConnected) {
                    var current = bodyCenter(enemy);
                    if (Math.hypot(current.x - point.x, current.y - point.y) <= 90) hit(enemy, position, SPECIAL_ODDS);
                }
            }, api.SLASH_STEPS[0][1]);
            setTimeout(function () {
                copy.kill();
                patch.remove();
                done();
            }, 950);
        }, 450);
    }

    function gravityWell(enemy, followUp) {
        var start = bodyCenter();
        var point = targetPoint(enemy);
        var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
        var pullMs = 850;
        api.lock();
        api.face(api.dirFor(point.x - start.x, point.y - start.y));
        api.pose([["charge", 400], ["wings", pullMs + 450]]);
        api.say("GIRATINA opened a GRAVITY WELL!");
        setTimeout(function () {
            if (enemy && enemy.isConnected) point = targetPoint(enemy);
            var well = effectAt("gira-distortion-field gira-gravity-well", point.x, point.y);
            well.style.setProperty("--field-size", WIND_RADIUS * 2 + "px");
            var targets = api.stickers();
            if (enemy && enemy.isConnected && !targets.includes(enemy)) targets.push(enemy);
            var caught = api.on("hunt") ? targets.flatMap(function (el) {
                var p = bodyCenter(el);
                var dx = p.x - point.x, dy = p.y - point.y;
                if (Math.hypot(dx, dy) > WIND_RADIUS) return [];
                CharStickers.claim(el, pullMs + 750);
                var x = -dx * 0.8, y = -dy * 0.8;
                var pull = reduced ? null : el.animate([
                    { translate: "0 0" }, { translate: x + "px " + y + "px" }
                ], { duration: pullMs, easing: "ease-in", fill: "forwards" });
                return [{ el: el, dx: dx, dy: dy, x: x, y: y, pull: pull }];
            }) : [];
            setTimeout(function () {
                function finish() {
                    caught.forEach(function (item) { if (item.pull) item.pull.cancel(); });
                    well.remove();
                    api.unlock();
                }
                if (followUp) {
                    followUp({ point: point, targets: caught.map(function (item) { return item.el; }) }, finish);
                    return;
                }
                well.classList.add("collapsing");
                caught.forEach(function (item) {
                    if (item.pull) item.pull.cancel();
                    if (!item.el.isConnected || !api.on("hunt")) return;
                    if (item.pull) {
                        var el = item.el;
                        el.style.transition = "none";
                        el.style.left = (el.offsetLeft + item.x) + "px";
                        el.style.top = (el.offsetTop + item.y) + "px";
                        el.getBoundingClientRect();
                    }
                    CharStickers.knock(item.el, item.dx || (!item.dy ? 1 : 0), item.dy, "Gravity Well");
                });
                setTimeout(finish, 450);
            }, pullMs);
        }, 400);
    }

    function randomCombo(enemy) {
        function nextTarget() {
            return enemy && enemy.isConnected ? enemy : api.stickers()[0];
        }
        var pairs = [
            function () {
                gravityWell(enemy, function (cluster, done) { shadowBall(enemy, done, cluster); });
            },
            function () { distortionField(enemy, function () { ominousWind(nextTarget()); }); },
            function () { distortionField(enemy, function () { mirrorRift(nextTarget()); }); },
            function () { mirrorRift(enemy, function () { shadowBall(nextTarget()); }); }
        ];
        pairs[Math.floor(Math.random() * pairs.length)]();
    }

    /* ---------- Distortion World ---------- */
    function distort() {
        if (!api.isFree()) return false;
        var root = document.documentElement;
        api.lock();
        api.face(0);
        api.pose([["wings", DISTORT_MS]]);
        api.say("The desktop was dragged into the DISTORTION WORLD!");
        if (window.CharGFX) CharGFX.atClient("warp", api.center(G().getBoundingClientRect()));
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
    var MOVES = {
        force: shadowForce, split: splitStrike, combo: randomCombo, "double-force": doubleShadowForce, ball: shadowBall,
        wind: ominousWind, field: distortionField, mirror: mirrorRift, gravity: gravityWell
    };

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
