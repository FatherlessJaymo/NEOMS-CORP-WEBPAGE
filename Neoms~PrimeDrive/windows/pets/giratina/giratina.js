/* ============================================================
   GIRATINA — desktop pet in the bottom-right corner.
============================================================ */
(function () {
    // Atlas rows (giratina-pmd.png); columns are directions D, DR, R, UR, U, UL, L, DL
    var ROW = { move: 0, startled: 2, windup: 3, slash: 4 };
    var DOWN = 0;

    var SHINY_ODDS = 16;
    var FIRST_TURN = [10, 20];
    var TURN_DELAY = [25, 60];
    var TURN_HOLD_MS = 2500;
    var DBL_MS = 250;
    var FIRST_FLY = [4, 8];
    var FLY_DELAY = [8, 20];
    var FLY_SPEED = 140;
    var FLY_TIME = [1.5, 6];
    var IDLE_FRAME_MS = 450;
    var FLY_FRAME_MS = 150;
    var SLASH_STEPS = [["windup", 180], ["slash", 280], ["windup", 160]];
    var STARTLED_MS = 900;
    var HUNT_CHANCE = 0.35;
    var BODY_INSET = [0.3, 0.25];
    var CLAW_ODDS = { slice: 0.1, knock: 0.55 };
    var KNOCK_DIST = [150, 320];
    var KNOCK_MS = 650;
    var SLICE_MS = 1100;

    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var shiny = Math.random() < 1 / SHINY_ODDS;
    var busy = false;
    var posing = false;
    var flying = false;
    var dir = DOWN;
    var moveFrame = 0;
    var link, sprite, clickTimer, flightTimer;

    function rand(min, max) {
        return min + Math.random() * (max - min);
    }

    function on(action) {
        if (typeof petOn !== "function") return true;
        return petOn("giratina.show") && (!action || petOn("giratina." + action));
    }

    function draw(row) {
        sprite.style.setProperty("--row", row);
        sprite.style.setProperty("--col", dir);
    }

    function face(d) {
        dir = d;
        if (!posing) draw(ROW.move + moveFrame);
    }

    function dirFor(dx, dy) {
        var step = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
        return (((2 - step) % 8) + 8) % 8;
    }

    function animate() {
        if (!posing) {
            moveFrame = 1 - moveFrame;
            draw(ROW.move + moveFrame);
        }
        setTimeout(animate, flying ? FLY_FRAME_MS : IDLE_FRAME_MS);
    }

    function setShiny(on) {
        shiny = !!on;
        link.classList.toggle("shiny", shiny);
    }

    
    function anchorToLeftTop() {
        link.style.left = link.offsetLeft + "px";
        link.style.top = link.offsetTop + "px";
        link.style.right = "auto";
        link.style.bottom = "auto";
    }

    function bounds() {
        var area = link.parentElement;
        return {
            w: Math.max(0, area.clientWidth - link.offsetWidth),
            h: Math.max(0, area.clientHeight - link.offsetHeight)
        };
    }

    function fly(tx, ty) {
        if (flying || busy || !on()) return;
        var b = bounds();
        var x0 = link.offsetLeft, y0 = link.offsetTop;
        var x = tx == null ? rand(0, b.w) : Math.max(0, Math.min(b.w, tx));
        var y = ty == null ? rand(30, b.h) : Math.max(0, Math.min(b.h, ty));
        var dx = x - x0, dy = y - y0;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 40) return;
        var secs = Math.max(FLY_TIME[0], Math.min(FLY_TIME[1], dist / FLY_SPEED));

        face(dirFor(dx, dy));

        flying = true;
        link.classList.add("flying");
        link.style.transition = "left " + secs + "s ease-in-out, top " + secs + "s ease-in-out";
        link.style.left = x + "px";
        link.style.top = y + "px";

        flightTimer = setTimeout(land, secs * 1000);
        watchStickers();
    }

    function land() {
        clearTimeout(flightTimer);
        flying = false;
        link.classList.remove("flying");
        link.style.transition = "";
        face(DOWN);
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
            if (!document.hidden && on("fly") && !(Math.random() < HUNT_CHANCE && on("hunt") && hunt())) fly();
            scheduleFlight(FLY_DELAY);
        }, rand(range[0], range[1]) * 1000);
    }

    /* ---------- Sticker hunting ---------- */
    function stickers() {
        return Array.prototype.slice.call(document.querySelectorAll("#Sticker-Board .Sticker"));
    }

    function bodyRect() {
        var r = link.getBoundingClientRect();
        var ix = r.width * BODY_INSET[0], iy = r.height * BODY_INSET[1];
        return { left: r.left + ix, top: r.top + iy, right: r.right - ix, bottom: r.bottom - iy };
    }

    function overlaps(a, b) {
        return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    }

    function center(r) {
        return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
    }

    function hunt() {
        var list = stickers();
        if (!list.length) return false;
        var s = list[Math.floor(Math.random() * list.length)].getBoundingClientRect();
        var area = link.parentElement.getBoundingClientRect();
        var c = center(s);
        fly(c.x - area.left - link.offsetWidth / 2, c.y - area.top - link.offsetHeight / 2);
        return flying;
    }

    function watchStickers() {
        if (!on("hunt")) return;
        var body = bodyRect();
        var ignore = stickers().filter(function (s) {
            return overlaps(body, s.getBoundingClientRect());
        });
        (function check() {
            if (!flying || !on("hunt")) return;
            var body = bodyRect();
            var hit = stickers().filter(function (s) {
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
            if (!el.isConnected) return;
            var roll = Math.random();
            var effect = roll < CLAW_ODDS.slice ? (on("slice") ? sliceSticker : knockSticker)
                : roll < CLAW_ODDS.slice + CLAW_ODDS.knock ? knockSticker : shakeSticker;
            effect(el, s.x - g.x, s.y - g.y);
        }, SLASH_STEPS[0][1]);
    }

    function say(msg) {
        if (typeof toast === "function") toast(msg, 2200);
    }

    function knockSticker(el, dx, dy) {
        var len = Math.sqrt(dx * dx + dy * dy) || 1;
        var dist = rand(KNOCK_DIST[0], KNOCK_DIST[1]);
        var x = parseFloat(el.style.left) || 0, y = parseFloat(el.style.top) || 0;
        var nx = Math.max(0, Math.min(window.innerWidth - el.offsetWidth, x + (dx / len) * dist));
        var ny = Math.max(0, Math.min(window.innerHeight - el.offsetHeight, y + (dy / len) * dist));
        var img = el.querySelector("img");
        el.style.transition = "left " + KNOCK_MS + "ms cubic-bezier(.2,.8,.3,1), top " + KNOCK_MS + "ms cubic-bezier(.2,.8,.3,1)";
        el.style.left = nx + "px";
        el.style.top = ny + "px";
        if (img && img.animate) img.animate(
            [{ transform: "rotate(0)" }, { transform: "rotate(" + (dx < 0 ? -720 : 720) + "deg)" }],
            { duration: KNOCK_MS, easing: "cubic-bezier(.2,.8,.3,1)" }
        );
        setTimeout(function () {
            el.style.transition = "";
            el.dataset.px = (nx / window.innerWidth) * 100;
            el.dataset.py = (ny / window.innerHeight) * 100;
            if (typeof saveBoard === "function") saveBoard();
        }, KNOCK_MS + 50);
        say("Shadow Claw knocked the sticker away!");
    }

    function shakeSticker(el) {
        var img = el.querySelector("img");
        if (el.animate) el.animate(
            [0, -8, 7, -6, 5, -3, 0].map(function (x) { return { transform: "translateX(" + x + "px)" }; }),
            { duration: 450 }
        );
        if (img && img.animate) img.animate(
            [{ filter: "brightness(3)" }, { filter: "brightness(1)" }, { filter: "brightness(2.5)" }, { filter: "brightness(1)" }],
            { duration: 450 }
        );
        say("It's not very effective...");
    }

    function sliceSticker(el, dx) {
        var img = el.querySelector("img");
        if (!img) return;
        var r = img.getBoundingClientRect();
        var halves = [
            { clip: "polygon(0 0, 62% 0, 38% 100%, 0 100%)", dir: -1 },
            { clip: "polygon(62% 0, 100% 0, 100% 100%, 38% 100%)", dir: 1 }
        ];
        halves.forEach(function (h) {
            var part = document.createElement("img");
            part.src = img.src;
            part.alt = "";
            part.style.cssText = "position:fixed;pointer-events:none;z-index:9500;image-rendering:pixelated;" +
                "left:" + r.left + "px;top:" + r.top + "px;width:" + r.width + "px;height:" + r.height + "px;" +
                "clip-path:" + h.clip + ";-webkit-clip-path:" + h.clip + ";";
            document.body.appendChild(part);
            var anim = part.animate([
                { transform: "none", opacity: 1 },
                { transform: "translate(" + 18 * h.dir + "px,-10px) rotate(" + 8 * h.dir + "deg)", opacity: 1, offset: 0.2 },
                { transform: "translate(" + 70 * h.dir + "px," + (window.innerHeight - r.top) + "px) rotate(" + 50 * h.dir + "deg)", opacity: 0 }
            ], { duration: SLICE_MS, easing: "ease-in" });
            anim.onfinish = function () { part.remove(); };
        });
        el.remove();
        if (typeof saveBoard === "function") saveBoard();
        if (typeof updateStickerCount === "function") updateStickerCount();
        say("It's super effective! The sticker was sliced in half!");
    }

    function pose(steps, done) {
        busy = posing = true;
        var t = 0;
        steps.forEach(function (s) {
            setTimeout(function () {
                draw(ROW[s[0]]);
            }, t);
            t += s[1];
        });
        setTimeout(function () {
            busy = posing = false;
            draw(ROW.move + moveFrame);
            if (done) done();
        }, t);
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
        busy = true;
        face(Math.floor(Math.random() * 8));
        setTimeout(function () {
            face(DOWN);
            busy = false;
        }, TURN_HOLD_MS);
    }

    function schedule(range) {
        setTimeout(function () {
            if (!document.hidden && on("turn")) turn();
            schedule(TURN_DELAY);
        }, rand(range[0], range[1]) * 1000);
    }

    window.giratinaSlash = slash;
    window.giratinaStartle = startle;
    window.giratinaTurn = turn;
    window.giratinaShiny = setShiny;
    window.giratinaFly = fly;
    window.giratinaHunt = hunt;

    document.addEventListener("DOMContentLoaded", function () {
        link = document.getElementById("desk-giratina");
        if (!link) return;
        sprite = link.querySelector(".giratina-sprite");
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
            if (!on("click")) return;
            if (flying) startle();
            else clickTimer = setTimeout(slash, DBL_MS);
        });
        link.addEventListener("contextmenu", function (e) {
            e.preventDefault();
            e.stopPropagation();
            if (typeof openWin === "function") openWin("pets");
        });
        document.addEventListener("petsettings", function (e) {
            if (e.detail.key !== "giratina.show") return;
            if (!e.detail.on && flying) halt();
            link.hidden = !e.detail.on;
        });
        link.hidden = !on();
        link.addEventListener("dblclick", function (e) {
            e.preventDefault();
            clearTimeout(clickTimer);
            window.open(link.href, "_blank");
        });

        if (!reduceMotion) {
            anchorToLeftTop();
            animate();
            schedule(FIRST_TURN);
            scheduleFlight(FIRST_FLY);
            
            window.addEventListener("resize", function () {
                if (flying) return;
                var b = bounds();
                link.style.left = Math.min(link.offsetLeft, b.w) + "px";
                link.style.top = Math.min(link.offsetTop, b.h) + "px";
            });
        }
    });
})();
