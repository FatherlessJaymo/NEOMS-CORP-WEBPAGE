/* ============================================================
   GIRATINA — desktop char in the bottom-right corner.
============================================================ */
(function () {
    if (typeof charsRegister === "function") charsRegister({
        name: "GIRATINA",
        order: 1,
        choices: [
            {
                key: "giratina.mode",
                label: "MODE",
                def: "auto",
                options: [
                    { value: "auto", label: "AUTO", hint: "Mostly cruises, sometimes hunts" },
                    { value: "cruise", label: "CRUISE", hint: "Slow, graceful flights only" },
                    { value: "hunt", label: "HUNT", hint: "Fast dashes, chases enemies" },
                    { value: "nap", label: "NAP", hint: "Sleeps until you pick another mode" }
                ]
            }
        ],
        toggles: [
            { key: "giratina.show", label: "Show on desktop" },
            { key: "giratina.fly", label: "Fly around" },
            { key: "giratina.turn", label: "Look around" },
            { key: "giratina.sleep", label: "Nap when idle" },
            { key: "giratina.click", label: "Shadow Claw on click" },
            { key: "giratina.hunt", label: "Attack enemies" },
            { key: "giratina.slice", label: "Can defeat enemies with a slice" },
            { key: "giratina.special", label: "Special attacks on hunts" },
            { key: "giratina.distort", label: "Distortion World (warps the desktop)" }
        ],
        specials: [
            { label: "SHADOW FORCE", call: "giratinaSpecial('force')" },
            { label: "SPLIT", call: "giratinaSpecial('split')" },
            { label: "COMBO", call: "giratinaSpecial('combo')" },
            { label: "DOUBLE SHADOW FORCE", call: "giratinaSpecial('double-force')" },
            { label: "SHADOW BALL", call: "giratinaSpecial('ball')" },
            { label: "OMINOUS WIND", call: "giratinaSpecial('wind')" },
            { label: "DISTORTION FIELD", call: "giratinaSpecial('field')" },
            { label: "MIRROR RIFT", call: "giratinaSpecial('mirror')" },
            { label: "GRAVITY WELL", call: "giratinaSpecial('gravity')" },
            { label: "DISTORT", call: "giratinaDistort()" }
        ],
        actions: [
            { label: "FLY", fn: "giratinaFly" },
            { label: "HUNT", fn: "giratinaHunt" },
            { label: "CLAW", fn: "giratinaSlash" }
        ]
    });

    // Atlas rows (giratina-pmd.png); columns are directions D, DR, R, UR, U, UL, L, DL
    var ROW = { move: 0, startled: 2, windup: 3, slash: 4, charge: 5, coil: 6, wings: 7, sleep: 8, dash: 10 };
    var DOWN = 0;

    var SHINY_ODDS = 16;
    var FIRST_TURN = [10, 20];
    var TURN_DELAY = [25, 60];
    var TURN_HOLD_MS = 2500;
    var DBL_MS = 250;
    var FIRST_FLY = [4, 8];
    var FLY_DELAY = [8, 20];
    var HUNT_MODE_DELAY = [1.5, 3.5];
    var IDLE_FRAME_MS = 450;
    // Flight modes: px per second, min/max seconds, easing for left/top, wingbeat ms, takeoff pose
    var MODES = {
        cruise: {
            speed: 60,
            time: [3, 12],
            ease: ["cubic-bezier(.37,0,.63,1)", "cubic-bezier(.25,.6,.4,1)"],
            frameMs: 320,
            prep: ["wings", 450]
        },
        hunt: {
            speed: 340,
            time: [0.6, 2.4],
            ease: ["cubic-bezier(.6,-0.15,.25,1.1)", "cubic-bezier(.6,-0.15,.25,1.1)"],
            frameMs: 90,
            prep: ["charge", 700]
        }
    };
    var SLASH_STEPS = [["windup", 180], ["slash", 280], ["windup", 160]];
    var STARTLED_MS = 900;
    var HUNT_CHANCE = 0.35;
    var BODY_INSET = [0.3, 0.25];
    var CLAW_ODDS = { slice: 0.1, knock: 0.55 };
    var COIL_CHANCE = 0.4;
    var SLEEP_AFTER_MS = 45000;
    var SLEEP_FRAME_MS = 900;
    var WAKE_CHANCE = 0.3;
    var SPECIAL_CHANCE = { auto: 0.15, hunt: 0.5 }; // share of hunts that become a special attack
    var DISTORT_CHANCE = 0.05; // per look-around tick

    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var shiny = Math.random() < 1 / SHINY_ODDS;
    var busy = false;
    var locked = false;
    var posing = false;
    var flying = false;
    var mode = MODES.cruise;
    var sleeping = false;
    var lastActive = Date.now();
    var dir = DOWN;
    var moveFrame = 0;
    var link, sprite, clickTimer, flightTimer;

    function build() {
        var desktop = document.getElementById("desktop");
        if (!desktop) return false;
        link = document.createElement("a");
        link.id = "desk-giratina";
        link.href = "https://pokemondb.net/pokedex/giratina";
        link.target = "_blank";
        link.title = "Click: Shadow Claw / Double-click: Pokédex / Right-click: Giratina settings";
        sprite = document.createElement("span");
        sprite.className = "giratina-sprite";
        sprite.setAttribute("role", "img");
        sprite.setAttribute("aria-label", "Giratina");
        link.appendChild(sprite);
        desktop.insertBefore(link, document.getElementById("icon-grid"));
        return true;
    }

    function rand(min, max) {
        return min + Math.random() * (max - min);
    }

    function on(action) {
        if (typeof charOn !== "function") return true;
        return charOn("giratina.show") && (!action || charOn("giratina." + action));
    }

    function behavior() {
        return typeof charGet === "function" ? charGet("giratina.mode", "auto") : "auto";
    }

    function draw(row) {
        sprite.style.setProperty("--row", row);
        sprite.style.setProperty("--col", dir);
    }

    function moveRow() {
        return flying && mode === MODES.hunt ? ROW.dash : ROW.move + moveFrame;
    }

    function face(d) {
        dir = d;
        if (!posing) draw(moveRow());
    }

    function dirFor(dx, dy) {
        var step = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
        return (((2 - step) % 8) + 8) % 8;
    }

    function animate() {
        if (sleeping) {
            moveFrame = 1 - moveFrame;
            draw(ROW.sleep + moveFrame);
            return setTimeout(animate, SLEEP_FRAME_MS);
        }
        if (!posing) {
            moveFrame = 1 - moveFrame;
            draw(moveRow());
        }
        setTimeout(animate, flying ? mode.frameMs : IDLE_FRAME_MS);
    }

    function setShiny(on) {
        shiny = !!on;
        link.classList.toggle("shiny", shiny);
    }

    
    function placeAtHome(point) {
        link.style.left = point.x + "px";
        link.style.top = point.y + "px";
        link.style.right = "auto";
        link.style.bottom = "auto";
    }

    function homePoint() {
        var b = bounds();
        var clock = document.getElementById("taskbar-clock");
        var area = link.parentElement.getBoundingClientRect();
        var x = clock ? center(clock.getBoundingClientRect()).x - area.left - link.offsetWidth / 2 : b.w;
        return { x: Math.max(0, Math.min(b.w, x)), y: Math.max(0, b.h - 8) };
    }

    function returnHome() {
        if (busy || flying || !on()) return false;
        var point = homePoint();
        if (reduceMotion || !on("fly")) {
            placeAtHome(point);
            return false;
        }
        return fly(point.x, point.y, "cruise", true);
    }

    function bounds() {
        var area = link.parentElement;
        return {
            w: Math.max(0, area.clientWidth - link.offsetWidth),
            h: Math.max(0, area.clientHeight - link.offsetHeight)
        };
    }

    function fly(tx, ty, modeName, returning) {
        if (flying || busy || !on()) return false;
        var m = MODES[modeName] || MODES.cruise;
        var b = bounds();
        var x0 = link.offsetLeft, y0 = link.offsetTop;
        var x = tx == null ? rand(0, b.w) : Math.max(0, Math.min(b.w, tx));
        var y = ty == null ? rand(30, b.h) : Math.max(0, Math.min(b.h, ty));
        var dx = x - x0, dy = y - y0;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < (returning ? 2 : 40)) return false;
        var secs = returning ? Math.max(0.45, Math.min(3, dist / 240)) :
            Math.max(m.time[0], Math.min(m.time[1], dist / m.speed));

        face(dirFor(dx, dy));
        pose([m.prep], function () {
            if (on()) launch(x, y, secs, m, returning);
        });
        return true;
    }

    function launch(x, y, secs, m, returning) {
        flying = true;
        mode = m;
        if (!posing) draw(moveRow());
        if (m === MODES.hunt && window.CharGFX) CharGFX.atClient("flight", center(link.getBoundingClientRect()));
        link.classList.add("flying");
        link.classList.toggle("hunting", m === MODES.hunt);
        link.style.transition = "left " + secs + "s " + m.ease[0] + ", top " + secs + "s " + m.ease[1];
        link.style.left = x + "px";
        link.style.top = y + "px";

        flightTimer = setTimeout(function () {
            land();
            if (returning) sleep();
        }, secs * 1000);
        if (!returning) watchStickers();
    }

    function land() {
        clearTimeout(flightTimer);
        flying = false;
        lastActive = Date.now();
        link.classList.remove("flying", "hunting");
        link.style.transition = "";
        face(DOWN);
    }

    function sleep() {
        if (sleeping || busy || flying || !on()) return;
        if (returnHome()) return;
        sleeping = busy = true;
        dir = DOWN;
        link.classList.add("sleeping");
        draw(ROW.sleep + moveFrame);
    }

    function wake() {
        if (!sleeping) return;
        sleeping = busy = false;
        lastActive = Date.now();
        link.classList.remove("sleeping");
        draw(ROW.move + moveFrame);
    }

    function watchIdle() {
        setInterval(function () {
            var nap = behavior() === "nap";
            if (!sleeping && !busy && !flying && (nap || (on("sleep") && Date.now() - lastActive > SLEEP_AFTER_MS))) sleep();
            else if (sleeping && !nap && !on("sleep")) wake();
        }, 5000);
    }

    function halt() {
        var x = link.offsetLeft, y = link.offsetTop;
        link.style.transition = "none";
        link.style.left = x + "px";
        link.style.top = y + "px";
        land();
    }

    function scheduleFlight(range) {
        setTimeout(function () {
            var b = behavior();
            if (b === "nap") return scheduleFlight(FLY_DELAY);
            if (sleeping && Math.random() < WAKE_CHANCE) wake();
            if (!document.hidden && on("fly")) {
                if (b === "cruise") fly();
                else if (b === "hunt") {
                    if (!(on("hunt") && hunt(true))) fly(null, null, "hunt");
                }
                else if (!(Math.random() < HUNT_CHANCE && on("hunt") && hunt(true))) fly();
            }
            scheduleFlight(behavior() === "hunt" ? HUNT_MODE_DELAY : FLY_DELAY);
        }, rand(range[0], range[1]) * 1000);
    }

    /* ---------- Sticker hunting ---------- */
    function stickers(includeClaimed) {
        return CharStickers.list(includeClaimed);
    }

    function bodyRect() {
        var r = link.getBoundingClientRect();
        var ix = r.width * BODY_INSET[0], iy = r.height * BODY_INSET[1];
        return { left: r.left + ix, top: r.top + iy, right: r.right - ix, bottom: r.bottom - iy };
    }

    var overlaps = CharStickers.overlaps;
    var center = CharStickers.center;

    function hunt(allowSpecial) {
        var list = stickers();
        if (!list.length) return false;
        var el = list[Math.floor(Math.random() * list.length)];
        CharStickers.claim(el, 6000);
        if (allowSpecial === true && on("special") && typeof giratinaSpecial === "function" &&
            Math.random() < (SPECIAL_CHANCE[behavior()] || 0)) {
            return giratinaSpecial(null, el);
        }
        var s = el.getBoundingClientRect();
        var area = link.parentElement.getBoundingClientRect();
        var c = center(s);
        return fly(c.x - area.left - link.offsetWidth / 2, c.y - area.top - link.offsetHeight / 2, "hunt");
    }

    function watchStickers() {
        if (!on("hunt") || behavior() === "cruise") return;
        var body = bodyRect();
        var ignore = stickers(true).filter(function (s) {
            return overlaps(body, s.getBoundingClientRect());
        });
        (function check() {
            if (!flying || !on("hunt")) return;
            var body = bodyRect();
            var hit = stickers(true).filter(function (s) {
                return ignore.indexOf(s) === -1 && overlaps(body, s.getBoundingClientRect());
            })[0];
            if (hit) clawSticker(hit);
            else requestAnimationFrame(check);
        })();
    }

    function clawSticker(el) {
        halt();
        var g = center(link.getBoundingClientRect()), s = center(el.getBoundingClientRect());
        face(dirFor(s.x - g.x, s.y - g.y));
        pose(SLASH_STEPS);
        setTimeout(function () {
            clawEffect(el, s.x - g.x, s.y - g.y);
        }, SLASH_STEPS[0][1]);
    }

    function clawEffect(el, dx, dy, odds) {
        CharStickers.hit(el, dx, dy, { odds: odds || CLAW_ODDS, slice: on("slice"), hunt: behavior() === "hunt", move: "Shadow Claw" });
    }

    function say(msg) {
        CharStickers.say(msg);
    }

    function pose(steps, done) {
        busy = posing = true;
        lastActive = Date.now();
        var t = 0;
        steps.forEach(function (s) {
            setTimeout(function () {
                draw(ROW[s[0]]);
            }, t);
            t += s[1];
        });
        setTimeout(function () {
            posing = false;
            busy = locked;
            draw(ROW.move + moveFrame);
            if (done) done();
        }, t);
    }

    function lock() {
        locked = busy = true;
        lastActive = Date.now();
    }

    function unlock() {
        locked = busy = posing = false;
        lastActive = Date.now();
        draw(ROW.move + moveFrame);
    }

    function slash() {
        if (busy || flying || !on()) return;
        pose(SLASH_STEPS);
        if (typeof toast === "function") toast("GIRATINA used SHADOW CLAW!", 1800);
    }

    function startle() {
        if (busy) return;
        halt();
        pose([["startled", STARTLED_MS]]);
    }

    function turn() {
        if (busy || flying) return;
        face(Math.floor(Math.random() * 8));
        if (Math.random() < COIL_CHANCE) {
            pose([["coil", TURN_HOLD_MS]], function () {
                face(DOWN);
            });
            return;
        }
        busy = true;
        lastActive = Date.now();
        setTimeout(function () {
            face(DOWN);
            busy = false;
        }, TURN_HOLD_MS);
    }

    function schedule(range) {
        setTimeout(function () {
            if (!document.hidden && !busy && !flying && on("distort") && typeof giratinaDistort === "function" &&
                Math.random() < DISTORT_CHANCE) giratinaDistort();
            else if (!document.hidden && on("turn")) turn();
            schedule(TURN_DELAY);
        }, rand(range[0], range[1]) * 1000);
    }

    window.giratinaSlash = slash;
    window.giratinaStartle = startle;
    window.giratinaTurn = turn;
    window.giratinaShiny = setShiny;
    window.giratinaFly = fly;
    window.giratinaHunt = hunt;
    window.giratinaSleep = sleep;
    window.giratinaWake = wake;

    // Internals for giratina-specials.js
    window.giratinaAPI = {
        ROW: ROW,
        SLASH_STEPS: SLASH_STEPS,
        MODES: MODES,
        el: function () { return link; },
        sprite: function () { return sprite; },
        isShiny: function () { return shiny; },
        isFree: function () { return !busy && !flying && !sleeping && on(); },
        canDuel: function () { return !flying && (!busy || sleeping) && on(); },
        lockForDuel: function () {
            wake();
            lock();
            posing = true;
        },
        dir: function () { return dir; },
        on: on,
        lock: lock,
        unlock: unlock,
        pose: pose,
        face: face,
        draw: draw,
        dirFor: dirFor,
        bounds: bounds,
        center: center,
        stickers: stickers,
        clawEffect: clawEffect,
        say: say,
        rand: rand
    };

    document.addEventListener("DOMContentLoaded", function () {
        if (!build()) return;
        face(DOWN);

        if (shiny) {
            setShiny(true);
            setTimeout(function () {
                if (typeof toast === "function") toast("✦ A SHINY GIRATINA APPEARED! ✦", 3500);
            }, 1500);
        }

        link.addEventListener("click", function (e) {
            e.preventDefault();
            clearTimeout(clickTimer);
            if (sleeping) {
                wake();
                startle();
                return;
            }
            if (!on("click")) return;
            if (flying) startle();
            else clickTimer = setTimeout(slash, DBL_MS);
        });
        bindCharSettingsMenu(link, "GIRATINA");
        document.addEventListener("charsettings", function (e) {
            if (e.detail.key === "giratina.mode") {
                if (e.detail.on === "nap") {
                    if (flying) halt();
                    sleep();
                } else wake();
                return;
            }
            if (e.detail.key !== "giratina.show") return;
            if (!e.detail.on && flying) halt();
            link.hidden = !e.detail.on;
            if (e.detail.on) placeAtHome(homePoint());
        });
        link.hidden = !on();
        if (on()) placeAtHome(homePoint());
        link.addEventListener("dblclick", function (e) {
            e.preventDefault();
            clearTimeout(clickTimer);
            window.open(link.href, "_blank");
        });

        if (!reduceMotion) {
            animate();
            schedule(FIRST_TURN);
            scheduleFlight(FIRST_FLY);
            watchIdle();

        }
        window.addEventListener("resize", function () {
            if (!on() || flying) return;
            if (sleeping) return placeAtHome(homePoint());
            var b = bounds();
            placeAtHome({ x: Math.min(b.w, link.offsetLeft), y: Math.min(b.h, link.offsetTop) });
        });
    });
})();
