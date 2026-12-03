/* ============================================================
   CHAR STICKERS — shared sticker targeting + hit effects
============================================================ */
(function () {
    var KNOCK_DIST = [150, 320];
    var KNOCK_MS = 650;
    var SLICE_MS = 1100;
    var DEFAULT_ODDS = { slice: 0.1, knock: 0.55 };

    function rand(min, max) {
        return min + Math.random() * (max - min);
    }

    function say(msg) {
        if (typeof toast === "function") toast(msg, 2200);
    }

    // Stickers on the board, minus ones another char is already attacking
    function list(includeClaimed) {
        return Array.prototype.slice.call(document.querySelectorAll("#Sticker-Board .Sticker")).filter(function (s) {
            return includeClaimed || !(s._charClaim > Date.now());
        });
    }

    function pick() {
        var l = list();
        return l.length ? l[Math.floor(Math.random() * l.length)] : null;
    }

    function claim(el, ms) {
        if (el) el._charClaim = Date.now() + (ms || 4000);
    }

    function overlaps(a, b) {
        return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    }

    function center(r) {
        return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
    }

    function gfx(el, kind, move) {
        if (window.CharGFX) CharGFX.impact(el, kind, move);
    }

    function knock(el, dx, dy, move) {
        gfx(el, "knock", move);
        if (el.onCharHit) return el.onCharHit("knock", dx, dy, move);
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
        say((move || "The attack") + " knocked the sticker away!");
    }

    function shake(el, move) {
        gfx(el, "shake", move);
        if (el.onCharHit) return el.onCharHit("shake", 0, 0, move);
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

    function slice(el, dx, move) {
        gfx(el, "slice", move);
        if (el.onCharHit) return el.onCharHit("slice", dx || 0, 0, move);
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

    // opts: { odds: {slice, knock}, slice: allowed?, hunt: Hunt mode?, move: "Shadow Claw" }
    function hit(el, dx, dy, opts) {
        if (!el || !el.isConnected) return;
        opts = opts || {};
        var odds = opts.odds || DEFAULT_ODDS;
        var defeat = odds.slice;
        var strongHit = odds.slice + odds.knock;
        if (opts.hunt && opts.slice !== false) {
            defeat = Math.max(0.4, defeat + 0.25);
            strongHit = Math.max(0.85, strongHit);
        }
        var roll = Math.random();
        if (roll < defeat && opts.slice !== false) slice(el, dx, opts.move);
        else if (roll < strongHit) knock(el, dx, dy, opts.move);
        else shake(el, opts.move);
    }

    window.CharStickers = {
        list: list,
        pick: pick,
        claim: claim,
        overlaps: overlaps,
        center: center,
        hit: hit,
        knock: knock,
        shake: shake,
        slice: slice,
        say: say
    };
})();
