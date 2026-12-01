/* ============================================================
   GIRATINA — desktop pet in the bottom-right corner.
============================================================ */
(function () {
    var SPRITE_DIR = "https://img.pokemondb.net/sprites/black-white/anim/";
    var FORMS = { origin: "ORIGIN", altered: "ALTERED" };

    var SHINY_ODDS = 16; 
    var FIRST_TURN = [10, 20]; 
    var TURN_DELAY = [25, 60]; 
    var TURN_HOLD_MS = 2500; 
    var GLITCH_MS = 500; 
    var DBL_MS = 250; 
    var FIRST_FLY = [4, 8]; 
    var FLY_DELAY = [8, 20]; 
    var FLY_SPEED = 140; 
    var FLY_TIME = [1.5, 6]; 

    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var form = "origin";
    var shiny = Math.random() < 1 / SHINY_ODDS;
    var busy = false;
    var flying = false;
    var side = "front";
    var link, img, clickTimer;

    function rand(min, max) {
        return min + Math.random() * (max - min);
    }

    function spriteUrl(f, side, isShiny) {
        var dir = (side === "back" ? "back-" : "") + (isShiny ? "shiny" : "normal");
        return SPRITE_DIR + dir + "/giratina-" + f + ".gif";
    }

    function show(s) {
        side = s;
        img.src = spriteUrl(form, s, shiny);
    }

    function setShiny(on) {
        shiny = !!on;
        link.classList.toggle("shiny", shiny);
        show(side);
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
        if (flying || busy) return;
        var b = bounds();
        var x0 = link.offsetLeft, y0 = link.offsetTop;
        var x = tx == null ? rand(0, b.w) : Math.max(0, Math.min(b.w, tx));
        var y = ty == null ? rand(30, b.h) : Math.max(0, Math.min(b.h, ty));
        var dx = x - x0, dy = y - y0;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 40) return;
        var secs = Math.max(FLY_TIME[0], Math.min(FLY_TIME[1], dist / FLY_SPEED));

        

        var away = dy < -0.6 * dist;
        show(away ? "back" : "front");
        link.classList.toggle("flip", away ? dx < 0 : dx > 0);

        flying = true;
        link.classList.add("flying");
        link.style.transition = "left " + secs + "s ease-in-out, top " + secs + "s ease-in-out";
        link.style.left = x + "px";
        link.style.top = y + "px";

        setTimeout(function () {
            flying = false;
            link.classList.remove("flying");
            link.style.transition = "";
            if (side === "back") show("front");
        }, secs * 1000);
    }

    function scheduleFlight(range) {
        setTimeout(function () {
            if (!document.hidden) fly();
            scheduleFlight(FLY_DELAY);
        }, rand(range[0], range[1]) * 1000);
    }

    function shift() {
        if (busy) return;
        busy = true;
        link.classList.add("glitch");

        setTimeout(function () {
            form = form === "origin" ? "altered" : "origin";
            show(side);
            if (typeof toast === "function")
                toast("GIRATINA // " + (shiny ? "SHINY " : "") + FORMS[form] + " FORME", 1800);
        }, GLITCH_MS / 2);

        setTimeout(function () {
            link.classList.remove("glitch");
            busy = false;
        }, GLITCH_MS);
    }

    function turn() {
        if (busy || flying) return;
        busy = true;
        show("back");
        setTimeout(function () {
            show("front");
            busy = false;
        }, TURN_HOLD_MS);
    }

    function schedule(range) {
        setTimeout(function () {
            if (!document.hidden) turn();
            schedule(TURN_DELAY);
        }, rand(range[0], range[1]) * 1000);
    }

    window.giratinaShift = shift;
    window.giratinaTurn = turn;
    window.giratinaShiny = setShiny;
    window.giratinaFly = fly;

    document.addEventListener("DOMContentLoaded", function () {
        link = document.getElementById("desk-giratina");
        if (!link) return;
        img = link.querySelector("img");

        Object.keys(FORMS).forEach(function (f) {
            new Image().src = spriteUrl(f, "front", shiny);
            new Image().src = spriteUrl(f, "back", shiny);
        });

        if (shiny) {
            setShiny(true);
            setTimeout(function () {
                if (typeof toast === "function") toast("✦ A SHINY GIRATINA APPEARED! ✦", 3500);
            }, 1500);
        }

        link.addEventListener("click", function (e) {
            e.preventDefault();
            clearTimeout(clickTimer);
            clickTimer = setTimeout(shift, DBL_MS);
        });
        link.addEventListener("dblclick", function (e) {
            e.preventDefault();
            clearTimeout(clickTimer);
            window.open(link.href, "_blank");
        });

        if (!reduceMotion) {
            anchorToLeftTop();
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
