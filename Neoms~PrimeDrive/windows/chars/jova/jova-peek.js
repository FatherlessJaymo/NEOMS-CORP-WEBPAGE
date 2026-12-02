/* ============================================================
   JOVA PEEK
============================================================ */
(function () {
    if (typeof charsRegister === "function") charsRegister({
        name: "JOVA",
        order: 4,
        toggles: [{ key: "jova.peek", label: "Peek from the bottom" }],
        actions: [{ label: "PEEK", fn: "jovaPeek" }]
    });

    var FRAME_DIR = "Neoms~Universal-Fonts+Images/Creator/frames/";
    var FRAMES = ["jova_001.png", "jova_002.png", "jova_003.png", "jova_004.png", "jova_005.png"];

    var FIRST_DELAY = [15, 30]; 
    var DELAY = [40, 100]; 
    var FRAME_MS = 80; 
    var SPINS = 3; 
    var HOLD_MS = 1400; 
    var MOVE_MS = 450; 

    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var busy = false;
    var stage, img;

    function rand(min, max) {
        return min + Math.random() * (max - min);
    }

    function build() {
        stage = document.createElement("div");
        stage.id = "jova-peek";
        stage.setAttribute("aria-hidden", "true");
        img = document.createElement("img");
        img.alt = "";
        img.title = "Right-click: Jova settings";
        img.src = FRAME_DIR + FRAMES[0];
        bindCharSettingsMenu(img, "JOVA");
        stage.appendChild(img);
        document.body.appendChild(stage);

        FRAMES.forEach(function (f) {
            new Image().src = FRAME_DIR + f;
        });
    }

    function peek() {
        if (busy || !stage) return;
        busy = true;

        var w = img.offsetWidth || 90;
        img.style.left = Math.round(rand(0.1, 0.9) * (window.innerWidth - w)) + "px";

        var i = 0;
        var total = SPINS * FRAMES.length;
        img.src = FRAME_DIR + FRAMES[0];
        stage.classList.add("up");

        var spin = setInterval(function () {
            i++;
            img.src = FRAME_DIR + FRAMES[i % FRAMES.length];
            if (i < total) return;

            clearInterval(spin);
            img.src = FRAME_DIR + FRAMES[0];
            setTimeout(function () {
                stage.classList.remove("up");
                setTimeout(function () {
                    busy = false;
                }, MOVE_MS);
            }, HOLD_MS);
        }, FRAME_MS);
    }

    function schedule(range) {
        setTimeout(function () {
            if (!document.hidden && (typeof charOn !== "function" || charOn("jova.peek"))) peek();
            schedule(DELAY);
        }, rand(range[0], range[1]) * 1000);
    }

    window.jovaPeek = peek;

    document.addEventListener("DOMContentLoaded", function () {
        build();
        if (!reduceMotion) schedule(FIRST_DELAY);
    });
})();
