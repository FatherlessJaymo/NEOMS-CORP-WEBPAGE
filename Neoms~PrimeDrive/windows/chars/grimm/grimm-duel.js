/* ============================================================
   GRIMM vs GIRATINA — rare duel
============================================================ */
(function () {
    var GAP = 240;
    var BODY_UP = 70;
    var OUTCOMES = [["giratina", 0.4], ["grimm", 0.4], ["draw", 0.2]];

    function outcome() {
        var r = Math.random(), acc = 0;
        for (var i = 0; i < OUTCOMES.length; i++) {
            acc += OUTCOMES[i][1];
            if (r < acc) return OUTCOMES[i][0];
        }
        return "draw";
    }

    function shake(el) {
        if (el && el.animate) el.animate(
            [0, -10, 9, -7, 5, -3, 0].map(function (x) { return { translate: x + "px 0" }; }),
            { duration: 420 }
        );
    }

    window.grimmDuel = function () {
        var G = window.grimmAPI, R = window.giratinaAPI;
        if (!G || !R || !G.isFree() || !R.isFree() || !G.on("duel")) return false;
        var rEl = R.el();
        if (!rEl || rEl.hidden) return false;

        var gc = G.toLocal(CharStickers.center(rEl.getBoundingClientRect()));
        var s = G.pos().x < gc.x ? -1 : 1;
        var start = { x: gc.x + s * GAP, y: gc.y + BODY_UP };
        var end = { x: gc.x - s * GAP, y: gc.y + BODY_UP };
        var result = outcome();

        G.lock();
        R.lock();
        CharStickers.say("The Troupe Master challenges GIRATINA to a duel!");

        G.teleport(start.x, start.y, function () {
            G.faceToward(gc.x);
            var me = G.toLocal(G.bodyCenter());
            R.face(R.dirFor(me.x - gc.x, me.y - gc.y));
            R.pose([["charge", 1300]]);
            G.play("bow", { done: function () {
                setTimeout(function () {
                    G.play("windup", { done: clash });
                }, 300);
            } });
        });

        function clash() {
            G.dashFx();
            G.play("slash");
            G.moveTo(end.x, end.y, 380, "cubic-bezier(.6,0,.4,1)");
            R.pose(R.SLASH_STEPS);
            setTimeout(function () {
                G.fx("burst", gc.x, gc.y);
                G.fx("flash", gc.x, gc.y);
                shake(rEl);
                shake(G.el());
            }, 190);
            setTimeout(finish, 650);
        }

        function finish() {
            var me = G.toLocal(G.bodyCenter());
            G.faceToward(gc.x);
            R.face(R.dirFor(me.x - gc.x, me.y - gc.y));
            if (result === "giratina") {
                CharStickers.say("GIRATINA wins! Grimm scatters into a swarm of flame...");
                R.pose([["wings", 1400]]);
                G.play("stagger", { done: function () {
                    G.fx("burst", me.x, me.y);
                    G.swarm(me.x, me.y, 7);
                    G.vanish(function () {
                        setTimeout(function () {
                            var b = G.bounds();
                            G.appear(G.rand(b.x0, b.x1), G.rand(b.y0 + 40, b.y1), G.unlock);
                        }, 1800);
                    });
                } });
            } else if (result === "grimm") {
                CharStickers.say("GRIMM wins! The Troupe Master takes a bow.");
                R.pose([["startled", 1400]]);
                G.play("roar");
                setTimeout(function () { G.flourish("bow"); }, 900);
            } else {
                CharStickers.say("It's a draw! The rivals part ways... for now.");
                R.pose([["wings", 1200]]);
                G.flourish("bow");
            }
            setTimeout(R.unlock, 1500);
        }
        return true;
    };
})();
