/* Scripted desktop duels between the combat characters. */
(function () {
    var running = false;
    var reach = { GIRATINA: 140, GRIMM: 130, STORM: 115, HELA: 150 };
    // Every attack each char can use in a duel; one is picked at random each round.
    var moves = {
        GIRATINA: [
            { name: "SHADOW CLAW", pose: "slash", type: "melee" },
            { name: "SHADOW FORCE", pose: "slash", type: "melee", vanish: true },
            { name: "SPLIT", pose: "slash", type: "melee", hits: 2 },
            { name: "DOUBLE SHADOW FORCE", pose: "slash", type: "melee", vanish: true, hits: 2 },
            { name: "SHADOW BALL", pose: "charge", type: "projectile", sprite: "ball" },
            { name: "OMINOUS WIND", pose: "coil", type: "zone", effect: "gira-ominous-wind" },
            { name: "DISTORTION FIELD", pose: "wings", type: "zone", effect: "gira-distortion-field" },
            { name: "MIRROR RIFT", pose: "coil", type: "zone", effect: "gira-distortion-field gira-mirror-rift" },
            { name: "GRAVITY WELL", pose: "charge", type: "zone", effect: "gira-distortion-field gira-gravity-well" }
        ],
        GRIMM: [
            { name: "AIR DASH SLASH", pose: "slash", type: "melee" },
            { name: "UPPERCUT", pose: "duelUppercut", type: "melee" },
            { name: "DASH", pose: "lance", type: "melee" },
            { name: "FIRE BATS", pose: "capespread", type: "projectile", sprite: "bat", count: 3 },
            { name: "PILLARS OF FLAME", pose: "capespike", type: "zone", effect: "spike" },
            { name: "SPIKED BALLOON", pose: "balloon", type: "zone", effect: "burst" },
            { name: "SPIRAL DIVE", pose: "drill", type: "melee" },
            { name: "CAPE SWOOP", pose: "swoop", type: "melee" }
        ],
        STORM: [
            { name: "SPIN", pose: "spin", type: "melee" },
            { name: "LIGHTNING BLAST", pose: "blast", type: "melee", effect: "flash" },
            { name: "LIGHTNING STRIKE", pose: "summon", type: "zone", effect: "bolt" },
            { name: "WIND GUST", pose: "gust", type: "projectile", sprite: "gustfly" },
            { name: "TORNADO", pose: "spin", type: "projectile", sprite: "tornado" },
            { name: "WIND SLASH", pose: "windslash", type: "melee" },
            { name: "WIND BLADES", pose: "windblades", type: "melee", hits: 2 },
            { name: "BALL LIGHTNING", pose: "orb", type: "melee", effect: "flash" },
            { name: "DIVE BOMB", pose: "dive", type: "melee" },
            { name: "WIND BURST", pose: "charged", type: "melee" },
            { name: "HURRICANE DASH", pose: "sprint", type: "melee" }
        ],
        HELA: [
            { name: "NECROSWORDS", pose: "blades", type: "projectile", sprite: "bladefly", count: 3 },
            { name: "FENRIR", pose: "fenrir", type: "projectile", sprite: "wolf" },
            { name: "GODDESS'S PUNISHMENT", pose: "punish", type: "projectile", sprite: "orb" },
            { name: "SPIKES", pose: "spikes", type: "projectile", sprite: "spikes" },
            { name: "DEATH BURST", pose: "aoe", type: "melee" },
            { name: "PUNISHMENT BARRAGE", pose: "barrage", type: "projectile", sprite: "orb", count: 4, gap: 600, end: "boomair" }
        ]
    };

    function pickMove(f) {
        var list = moves[f.name].filter(function (m) { return m !== f.lastMove; });
        f.lastMove = list[Math.floor(Math.random() * list.length)];
        return f.lastMove;
    }

    // The end of Grimm's regular uppercut blends into his vanish.
    if (window.GRIMM_ATLAS) {
        var uppercut = GRIMM_ATLAS.anims.uppercut;
        GRIMM_ATLAS.anims.duelUppercut = Object.assign({}, uppercut, {
            frames: uppercut.frames.slice(0, 2)
        });
    }

    function fighterAPI(name) {
        return {
            GIRATINA: window.giratinaAPI,
            GRIMM: window.grimmAPI,
            STORM: window.stormAPI,
            HELA: window.helaAPI
        }[name];
    }

    window.canCharDuel = function (name) {
        return !!fighterAPI(name);
    };

    function fighter(name) {
        var api = fighterAPI(name);
        return api && { name: name, api: api, el: api.el(), x: 0, y: 0, movement: null, wins: 0 };
    }

    function pose(f, phase, direction, attack) {
        var api = f.api;
        if (f.name === "GIRATINA") {
            api.face(api.dirFor(direction, 0));
            api.draw(api.ROW[phase === "strike" ? attack :
                phase === "ready" ? "windup" :
                    phase === "defeat" ? "sleep" : "startled"]);
        } else {
            var poses = {
                GRIMM: { ready: "windup", recoil: "evade", defeat: "stagger" },
                STORM: { ready: "armsup", recoil: "dodge", defeat: "knockdown" },
                HELA: { ready: "idle", recoil: "hit", defeat: "knockdown" }
            }[f.name];
            api.face(direction);
            if (phase === "defeat" && falls[f.name]) return playSeq(api, falls[f.name]);
            api.play(phase === "strike" ? attack : poses[phase]);
        }
    }

    // Knocked out at the end of a duel, then back on their feet afterwards
    var falls = {
        STORM: ["kd", "knockdown", "bounce", "defeat"],
        HELA: ["knockdown", "defeat"]
    };
    var recoveries = {
        GRIMM: [["rise"]],
        STORM: [["getup"]],
        HELA: [["getup"], ["bounce", "kdfall"]]
    };

    function playSeq(api, names, done) {
        api.play(names[0], { done: names.length > 1 ? function () { playSeq(api, names.slice(1), done); } : done });
    }

    function translation(x, y) {
        return x + "px " + y + "px";
    }

    function move(f, x, y, duration, beats = []) {
        if (f.movement) f.movement.cancel();
        f.movement = f.el.animate([
            { translate: translation(f.x, f.y) },
            ...beats,
            { translate: translation(x, y) }
        ], { duration: duration, easing: "ease-in-out", fill: "forwards" });
        f.x = x;
        f.y = y;
        return f.movement.finished;
    }

    function flash(desktop, x, y) {
        var ring = document.createElement("div");
        ring.className = "char-duel-clash";
        ring.style.left = x + "px";
        ring.style.top = y + "px";
        desktop.appendChild(ring);
        var effect = ring.animate([
            { transform: "translate(-50%, -50%) scale(.35)", opacity: 1 },
            { transform: "translate(-50%, -50%) scale(2.5)", opacity: 0 }
        ], { duration: 320 });
        effect.onfinish = function () { ring.remove(); };
    }

    function wait(ms) {
        return new Promise(function (resolve) { setTimeout(resolve, ms); });
    }

    function effectAt(desktop, className, x, y, ms, vars) {
        var el = document.createElement("div");
        el.className = className;
        el.style.left = x + "px";
        el.style.top = y + "px";
        Object.keys(vars || {}).forEach(function (k) { el.style.setProperty(k, vars[k]); });
        desktop.appendChild(el);
        setTimeout(function () { el.remove(); }, ms);
    }

    var SPARK = { GIRATINA: "cosmic", GRIMM: "fire", STORM: "electric", HELA: "sonic" };

    function gfx(name, x, y) {
        if (window.CharGFX) CharGFX.at(name, x, y);
    }

    // Visuals where an attack lands
    function attackEffect(desktop, f, attack, x, y) {
        if (window.CharGFX) CharGFX.spark(SPARK[f.name], x, y);
        if (f.name === "GIRATINA") {
            if (attack.type === "zone") {
                effectAt(desktop, attack.effect, x, y, 720, { "--wind-diameter": "200px", "--field-size": "190px" });
            } else if (attack.type === "melee") {
                effectAt(desktop, "gira-xslash", x, y, 700);
            } else {
                effectAt(desktop, "gira-shadow-impact", x, y, 420);
            }
        } else if (f.name === "GRIMM") {
            if (attack.effect === "spike") {
                [-60, 0, 60].forEach(function (dx, i) {
                    setTimeout(function () {
                        f.api.fx("spike", x + dx, y + 60, { fps: 14 }).style.transform = "scale(1.6)";
                    }, i * 70);
                });
            } else {
                f.api.fx("burst", x, y, { loop: false });
            }
        } else if (f.name === "STORM") {
            if (attack.effect === "bolt") f.api.fx("bolt", x, y + 60, { className: "storm-bolt" });
            if (attack.sprite === "gustfly") f.api.fx("gustout", x, y);
            if (attack.sprite === "tornado") f.api.fx("tornadoout", x, y + 60);
            if ((attack.effect === "bolt" || attack.effect === "flash") && typeof stormFlash === "function") stormFlash();
        } else if (f.name === "HELA") {
            var end = attack.end || { bladefly: "bladeend", wolf: "wolfend", spikes: "spikeend" }[attack.sprite] || "boom";
            f.api.fx(end, x, y);
        }
    }

    // Melee attacks close the gap first; Shadow Force sinks out and reappears beside the foe
    async function lunge(f, x, y, toX, toY, attack, reduce) {
        var dx = toX - x, dy = toY - y;
        var dist = Math.hypot(dx, dy);
        var stop = reach[f.name] * 0.7;
        if (dist <= stop) return;
        var k = (dist - stop) / dist;
        if (!reduce) gfx(attack.vanish ? "swap" : "dodgedust", x, y + (attack.vanish ? 0 : 60));
        if (attack.vanish && !reduce) {
            var sinkOut = f.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: "forwards" });
            await sinkOut.finished;
            await move(f, f.x + dx * k, f.y + dy * k, 0);
            sinkOut.cancel();
            await f.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 }).finished;
        } else {
            await move(f, f.x + dx * k, f.y + dy * k, reduce ? 0 : 280);
        }
    }

    async function duelProjectile(desktop, f, attack, fromX, fromY, toX, toY) {
        var x = fromX + Math.sign(toX - fromX) * Math.min(30, Math.abs(toX - fromX) / 2);
        var sprite;
        if (attack.sprite === "ball") {
            sprite = document.createElement("div");
            sprite.className = "gira-shadow-ball";
            sprite.style.left = x + "px";
            sprite.style.top = fromY + "px";
            desktop.appendChild(sprite);
        } else {
            sprite = f.api.fx(attack.sprite, x, fromY, { loop: true, face: f.dir });
            if (f.name === "GRIMM") sprite.classList.add("grimm-flame");
        }
        try {
            await sprite.animate([
                { translate: "0 0" },
                { translate: translation(toX - x, toY - fromY) }
            ], { duration: Math.max(220, Math.min(620, Math.hypot(toX - x, toY - fromY) / 1.25)),
                easing: "linear", fill: "forwards" }).finished;
        } finally {
            if (sprite.kill) sprite.kill();
            else sprite.remove();
        }
    }

    async function duel(fighters) {
        var desktop = document.getElementById("desktop");
        var area = desktop.getBoundingClientRect();
        var positions = fighters.map(function (f) {
            return f.api.bodyCenter ? f.api.bodyCenter() : CharStickers.center(f.el.getBoundingClientRect());
        });
        var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
        var setup = 0;

        function pushBack(f, finishing) {
            var x = positions[f.index].x - area.left;
            var y = positions[f.index].y - area.top;
            var edge = Math.min(54, area.width / 2);
            var endX = Math.max(edge, Math.min(area.width - edge, x + f.x - f.dir * (finishing ? 180 : 110)));
            var endY = Math.min(area.height - Math.min(48, area.height / 2), y + f.y + (finishing ? 105 : 24));
            return move(f, endX - x, endY - y, reduce ? 0 : finishing ? 500 : 340, reduce ? [] : [
                { translate: translation((f.x + endX - x) / 2, f.y - (finishing ? 30 : 20)), offset: 0.46 }
            ]);
        }

        try {
            fighters.forEach(function (f, i) {
                (f.api.lockForDuel || f.api.lock)();
                setup++;
                f.el.classList.add("char-dueling");
                f.index = i;
                if (!reduce) gfx("alert", positions[i].x - area.left, positions[i].y - area.top - 80);
            });
            for (var round = 0; round < 3; round++) {
                if (fighters.some(function (f) { return f.el.hidden; })) return;
                var direction = positions[0].x + fighters[0].x <= positions[1].x + fighters[1].x ? 1 : -1;
                fighters[0].dir = direction;
                fighters[1].dir = -direction;
                fighters.forEach(function (f) { pose(f, "ready", f.dir); });
                await wait(reduce ? 180 : 560);
                var striker = fighters[Math.random() < 0.5 ? 0 : 1];
                var struck = fighters[1 - striker.index];
                var hitX = positions[struck.index].x - area.left + struck.x;
                var hitY = positions[struck.index].y - area.top + struck.y;
                var fromX = positions[striker.index].x - area.left + striker.x;
                var fromY = positions[striker.index].y - area.top + striker.y;
                var attack = pickMove(striker);
                CharStickers.say(striker.name + " used " + attack.name + "!");
                if (attack.type === "melee") {
                    await lunge(striker, fromX, fromY, hitX, hitY, attack, reduce);
                    fromX = positions[striker.index].x - area.left + striker.x;
                    fromY = positions[striker.index].y - area.top + striker.y;
                }
                pose(striker, "strike", striker.dir, attack.pose);
                if (!reduce && attack.type === "projectile") {
                    await wait(180);
                    var shots = [];
                    for (var s = 0; s < (attack.count || 1); s++) {
                        shots.push(wait(s * (attack.gap || 160)).then(duelProjectile.bind(null, desktop, striker, attack,
                            fromX, fromY + (s - ((attack.count || 1) - 1) / 2) * 30, hitX, hitY)).then(function () {
                            attackEffect(desktop, striker, attack, hitX, hitY);
                            flash(desktop, hitX, hitY);
                            pose(struck, "recoil", struck.dir);
                        }));
                    }
                    await Promise.all(shots);
                } else {
                    await wait(reduce ? 180 : attack.type === "zone" ? 600 : 480);
                }
                striker.wins++;
                if (!reduce && attack.type !== "projectile") {
                    for (var h = 0; h < (attack.hits || 1); h++) {
                        if (h) await wait(160);
                        attackEffect(desktop, striker, attack, hitX, hitY);
                        flash(desktop, hitX, hitY);
                    }
                }
                pose(struck, "recoil", struck.dir);
                await pushBack(struck, false);
                await wait(reduce ? 160 : 350);
            }

            var winner = fighters[fighters[0].wins > fighters[1].wins ? 0 : 1];
            var defeated = fighters[1 - winner.index];
            pose(defeated, "defeat", defeated.dir);
            if (window.CharGFX && !reduce) CharGFX.ko(positions[defeated.index].x - area.left + defeated.x,
                positions[defeated.index].y - area.top + defeated.y);
            CharStickers.say(winner.name + " defeated " + defeated.name + "!");
            await pushBack(defeated, true);
            if (defeated.name === "STORM" || defeated.name === "HELA") await wait(reduce ? 750 : 260);
            defeated.fade = defeated.el.animate([{ opacity: 1 }, { opacity: 0 }], {
                duration: reduce ? 0 : 280, fill: "forwards"
            });
            await defeated.fade.finished;
            await wait(700);
            if (winner.x || winner.y) {
                if (winner.api.moveTo) {
                    var pos = winner.api.pos();
                    winner.api.moveTo(pos.x + winner.x, pos.y + winner.y);
                } else {
                    var bounds = winner.api.bounds();
                    winner.el.style.left = Math.max(0, Math.min(bounds.w, winner.el.offsetLeft + winner.x)) + "px";
                    winner.el.style.top = Math.max(0, Math.min(bounds.h, winner.el.offsetTop + winner.y)) + "px";
                }
            }
        } finally {
            fighters.slice(0, setup).forEach(function (f) {
                if (f.movement) f.movement.cancel();
                f.el.classList.remove("char-dueling");
                var recover = f.fade && recoveries[f.name];
                if (f.fade) f.fade.cancel();
                if (recover && window.CharGFX) CharGFX.atClient("regen", f.api.bodyCenter ? f.api.bodyCenter() : CharStickers.center(f.el.getBoundingClientRect()));
                if (recover) playSeq(f.api, recover[Math.floor(Math.random() * recover.length)], f.api.unlock);
                else f.api.unlock();
            });
        }
    }

    async function runDuel(fighters, status) {
        running = true;
        CharStickers.say(fighters[0].name + " challenges " + fighters[1].name + "!");
        try {
            await duel(fighters);
        } catch (error) {
            if (status) status.textContent = "The duel was interrupted.";
            console.error(error);
        } finally {
            running = false;
        }
    }

    window.startAutomaticGrimmDuel = function () {
        if (running || !charOn("grimm.duel")) return false;
        var fighters = [fighter("GRIMM"), fighter("GIRATINA")];
        if (fighters.some(function (f) { return !f || !f.el || f.el.hidden || !f.api.isFree(); })) return false;
        runDuel(fighters);
        return true;
    };

    window.startCharDuel = async function (event, name) {
        event.preventDefault();
        var form = event.currentTarget;
        var opponent = form.elements.opponent.value;
        var status = form.querySelector(".chars-duel-status");
        if (!opponent || opponent === name) return;
        if (running) {
            status.textContent = "A duel is already in progress.";
            return;
        }
        var fighters = [fighter(name), fighter(opponent)];
        if (fighters.some(function (f) { return !f || !f.el; })) return;
        var hidden = fighters.find(function (f) { return f.el.hidden; });
        if (hidden) {
            status.textContent = "Show " + hidden.name + " on the desktop first.";
            return;
        }
        var unavailable = fighters.find(function (f) { return !(f.api.canDuel || f.api.isFree)(); });
        if (unavailable) {
            status.textContent = unavailable.name + " is busy. Try again when they're idle.";
            return;
        }
        status.textContent = "";
        minWin("chars");
        await runDuel(fighters, status);
    };
})();
