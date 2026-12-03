/* ============================================================
   STORM — weather event
============================================================ */
(function () {
    var STORM_MS = 6500;   // rain + lightning
    var STRIKES = 5;
    var STICKER_STRIKE_CHANCE = 0.6;
    var ODDS = { slice: 0.1, knock: 0.7 };

    function overlay(cls) {
        var el = document.createElement("div");
        el.className = cls;
        document.body.appendChild(el);
        requestAnimationFrame(function () { el.classList.add("on"); });
        return el;
    }

    function fadeOut(el) {
        el.classList.remove("on");
        setTimeout(function () { el.remove(); }, 900);
    }

    window.stormWeather = function () {
        var R = window.stormAPI;
        if (!R || !R.isFree() || !R.on()) return false;
        var area = R.el().parentElement;
        var b = R.bounds();
        R.lock();
        CharStickers.say("STORM is summoning a STORM...");

        R.travel(area.clientWidth / 2, b.y0 + 40, true, function () {
            R.play("rise", { done: function () { R.play("special", { done: function () { R.play("armsup"); } }); } });
            var dark = overlay("storm-dark");
            var rain = overlay("storm-rain");

            // random strikes: some at stickers, the rest at random spots
            for (var i = 0; i < STRIKES; i++) {
                setTimeout(function () {
                    var st = Math.random() < STICKER_STRIKE_CHANCE ? CharStickers.pick() : null;
                    var x, ground;
                    if (st) {
                        var r = st.getBoundingClientRect();
                        x = R.toLocal(CharStickers.center(r)).x;
                        ground = R.toLocal({ x: 0, y: r.bottom }).y;
                    } else {
                        x = R.rand(80, area.clientWidth - 80);
                        ground = area.clientHeight;
                    }
                    R.fx("bolt", x, ground, { className: "storm-bolt" });
                    if (window.CharGFX) CharGFX.at("zapline", x, ground - 20);
                    if (typeof stormFlash === "function") stormFlash();
                    if (st && R.on("hunt")) {
                        setTimeout(function () {
                            CharStickers.hit(st, R.rand(-1, 1), -1, { odds: ODDS, slice: R.on("slice"), hunt: R.mode() === "hunt", move: "The storm's lightning" });
                        }, 100);
                    }
                }, 1400 + i * (STORM_MS - 1800) / STRIKES + R.rand(-250, 250));
            }

            // finale: lightning crashes down on Storm herself, then the sky clears
            setTimeout(function () {
                R.play("crash", { done: function () { R.play("crashend", { done: R.unlock }); } });
                var p = R.pos();
                R.fx("bolt", p.x, p.y, { className: "storm-bolt" });
                if (typeof stormFlash === "function") stormFlash();
                fadeOut(rain);
                fadeOut(dark);
                CharStickers.say("The storm passes.");
            }, STORM_MS);
        });
        return true;
    };
})();
