/* ============================================================
   PETS — settings window
============================================================ */
(function () {
    var PETS_KEY = "neoms_pets_v1";

    var PETS = [
        {
            name: "GIRATINA",
            toggles: [
                { key: "giratina.show", label: "Show on desktop" },
                { key: "giratina.fly", label: "Fly around" },
                { key: "giratina.turn", label: "Look around" },
                { key: "giratina.click", label: "Shadow Claw on click" },
                { key: "giratina.hunt", label: "Attack stickers" },
                { key: "giratina.slice", label: "Can slice stickers (deletes them)" }
            ],
            actions: [
                { label: "FLY", fn: "giratinaFly" },
                { label: "HUNT", fn: "giratinaHunt" },
                { label: "CLAW", fn: "giratinaSlash" }
            ]
        },
        {
            name: "JOVA",
            toggles: [{ key: "jova.peek", label: "Peek from the bottom" }],
            actions: [{ label: "PEEK", fn: "jovaPeek" }]
        }
    ];

    var settings = {};
    try {
        settings = JSON.parse(localStorage.getItem(PETS_KEY) || "{}") || {};
    } catch (e) {}

    window.petOn = function (key) {
        return settings[key] !== false;
    };

    window.setPet = function (key, on) {
        settings[key] = !!on;
        try {
            localStorage.setItem(PETS_KEY, JSON.stringify(settings));
        } catch (e) {}
        document.dispatchEvent(new CustomEvent("petsettings", { detail: { key: key, on: !!on } }));
    };

    window.buildPets = function () {
        return PETS.map(function (pet) {
            var rows = pet.toggles.map(function (t) {
                return (
                    '<label class="pets-row">' +
                    '<input type="checkbox"' + (petOn(t.key) ? " checked" : "") +
                    " onchange=\"setPet('" + t.key + "', this.checked)\" />" +
                    "<span>" + t.label + "</span>" +
                    "</label>"
                );
            }).join("");
            var btns = pet.actions.map(function (a) {
                return '<button class="pets-btn" onclick="if (typeof ' + a.fn + " === 'function') " + a.fn + '()">' + a.label + "</button>";
            }).join("");
            return (
                '<div class="pets-card">' +
                '<div class="pets-head"><span>' + pet.name + '</span><span class="pets-btns">' + btns + "</span></div>" +
                rows +
                "</div>"
            );
        }).join("");
    };
})();
