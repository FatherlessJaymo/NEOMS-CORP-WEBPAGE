/* ============================================================
   CHARS — settings window
============================================================ */
(function () {
    var CHARS_KEY = "neoms_chars_v1";

    // Filled by each char's own script via charsRegister({...})
    var CHARS = [];

    window.charsRegister = function (char) {
        CHARS.push(char);
        CHARS.sort(function (a, b) {
            return (a.order || 99) - (b.order || 99);
        });
    };

    var settings = {};
    try {
        settings = JSON.parse(localStorage.getItem(CHARS_KEY) || localStorage.getItem("neoms_pets_v1") || "{}") || {};
    } catch (e) {}

    window.charOn = function (key) {
        return settings[key] !== false;
    };

    window.charGet = function (key, def) {
        return settings[key] == null ? def : settings[key];
    };

    window.setChar = function (key, on) {
        settings[key] = !!on;
        save(key, !!on);
    };

    window.setCharChoice = function (key, value, btn) {
        settings[key] = value;
        if (btn) {
            btn.parentNode.querySelectorAll(".chars-seg-btn").forEach(function (b) {
                b.classList.toggle("active", b === btn);
            });
            var hint = btn.closest(".chars-choice").querySelector(".chars-hint");
            if (hint) hint.textContent = btn.title;
        }
        save(key, value);
    };

    function save(key, value) {
        try {
            localStorage.setItem(CHARS_KEY, JSON.stringify(settings));
        } catch (e) {}
        document.dispatchEvent(new CustomEvent("charsettings", { detail: { key: key, on: value } }));
    }

    function choiceHtml(c) {
        var cur = charGet(c.key, c.def);
        var hint = "";
        var btns = c.options.map(function (o) {
            if (o.value === cur) hint = o.hint;
            return (
                '<button class="chars-seg-btn' + (o.value === cur ? " active" : "") + '" title="' + o.hint + '"' +
                " onclick=\"setCharChoice('" + c.key + "', '" + o.value + "', this)\">" + o.label + "</button>"
            );
        }).join("");
        return (
            '<div class="chars-choice">' +
            '<div class="chars-choice-row"><span class="chars-choice-label">' + c.label + '</span><span class="chars-seg">' + btns + "</span></div>" +
            '<div class="chars-hint">' + hint + "</div>" +
            "</div>"
        );
    }

    function specialsHtml(list) {
        var fn = function (s) {
            return s.call.split("(")[0];
        };
        return (
            '<div class="chars-choice"><div class="chars-choice-row"><span class="chars-choice-label">SPECIAL</span>' +
            '<span class="chars-btns chars-specials">' +
            list.map(function (s) {
                return '<button class="chars-btn chars-btn-special" onclick="if (typeof ' + fn(s) + " === 'function') " + s.call + '">' + s.label + "</button>";
            }).join("") +
            "</span></div></div>"
        );
    }

    window.buildChars = function () {
        return CHARS.map(function (char) {
            char.toggles = char.toggles || [];
            char.actions = char.actions || [];
            var rows = char.toggles.map(function (t) {
                return (
                    '<label class="chars-row">' +
                    '<input type="checkbox"' + (charOn(t.key) ? " checked" : "") +
                    " onchange=\"setChar('" + t.key + "', this.checked)\" />" +
                    "<span>" + t.label + "</span>" +
                    "</label>"
                );
            }).join("");
            var btns = char.actions.map(function (a) {
                return '<button class="chars-btn" onclick="if (typeof ' + a.fn + " === 'function') " + a.fn + '()">' + a.label + "</button>";
            }).join("");
            return (
                '<div class="chars-card">' +
                '<div class="chars-head"><span>' + char.name + '</span><span class="chars-btns">' + btns + "</span></div>" +
                (char.choices || []).map(choiceHtml).join("") +
                (char.specials ? specialsHtml(char.specials) : "") +
                (char.toggles.length > 2
                    ? '<details class="chars-more"><summary>SETTINGS</summary>' + rows + "</details>"
                    : rows) +
                "</div>"
            );
        }).join("");
    };
})();
