/* ============================================================
   CHARS — settings window
============================================================ */
(function () {
    var CHARS_KEY = "neoms_chars_v1";
    // Desktop visibility starts fresh on each page load.
    var visibility = {
        "giratina.show": true,
        "grimm.show": false,
        "storm.show": false,
        "hela.show": false,
        "jova.peek": false
    };

    // Filled by each char's own script via charsRegister({...})
    var CHARS = [];
    var GAMES = {
        GIRATINA: "Pokémon Mystery Dungeon",
        GRIMM: "Hollow Knight",
        STORM: "Marvel Cosmic Invasion",
        HELA: "Marvel Cosmic Invasion",
        JOVA: "NEOMS"
    };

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
        return Object.hasOwn(visibility, key) ? visibility[key] : charGet(key, true) !== false;
    };

    window.charGet = function (key, def) {
        return settings[key] == null ? def : settings[key];
    };

    window.setChar = function (key, on) {
        var isVisibility = Object.hasOwn(visibility, key);
        var target = isVisibility ? visibility : settings;
        target[key] = !!on;
        document.querySelectorAll('.chars-picker input[name="' + key + '"]').forEach(function (input) {
            input.checked = target[key];
        });
        save(key, target[key], !isVisibility);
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

    function save(key, value, persist = true) {
        if (persist) {
            try {
                localStorage.setItem(CHARS_KEY, JSON.stringify(settings));
            } catch (e) {}
        }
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

    function iconHtml(char) {
        var base = "Neoms~Universal-Fonts+Images/";
        if (char.name === "JOVA") return '<img src="' + base + 'Creator/Creator-icon.png" alt="">';
        if (char.name === "GIRATINA") return '<span class="giratina-sprite"></span>';
        var atlas = { STORM: window.STORM_ATLAS, HELA: window.HELA_ATLAS }[char.name] || window.GRIMM_ATLAS;
        if (!atlas) return "";
        var frame = atlas.frames[atlas.anims.idle.frames[0]];
        var src = typeof atlas.src === "string" ? atlas.src : atlas.src.classic || atlas.src.main;
        var scale = 84 / Math.max(frame[2], frame[3]);
        return '<span class="chars-portrait" style="background-image:url(\'' + src + '\');width:' +
            frame[2] + 'px;height:' + frame[3] + 'px;background-position:-' + frame[0] +
            'px -' + frame[1] + 'px;transform:scale(' + scale + ')"></span>';
    }

    window.showCharSettings = function (button, index) {
        var picker = button.closest(".chars-picker");
        var roster = picker.querySelector(".chars-roster");
        roster.hidden = index !== undefined;
        picker.querySelectorAll(".chars-detail").forEach(function (panel, i) {
            panel.hidden = i !== index;
            if (!panel.hidden) panel.querySelector(".chars-back").focus();
        });
        if (!roster.hidden) roster.querySelector(".chars-tile[aria-controls='" +
            button.closest(".chars-detail").id + "']").focus();
    };

    window.selectCharGame = function (tab) {
        var roster = tab.closest(".chars-roster");
        roster.querySelectorAll('[role="tab"]').forEach(function (item) {
            var active = item === tab;
            item.setAttribute("aria-selected", active);
            item.tabIndex = active ? 0 : -1;
            roster.querySelector("#" + item.getAttribute("aria-controls")).hidden = !active;
        });
        tab.focus();
    };

    window.handleCharGameKeys = function (event) {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        var tabs = Array.from(event.currentTarget.querySelectorAll('[role="tab"]'));
        var index = tabs.indexOf(event.target);
        if (index === -1) return;
        event.preventDefault();
        if (event.key === "Home") index = 0;
        else if (event.key === "End") index = tabs.length - 1;
        else index = (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
        selectCharGame(tabs[index]);
    };

    window.bindCharSettingsMenu = function (sprite, name) {
        sprite.addEventListener("contextmenu", function (event) {
            event.preventDefault();
            event.stopPropagation();
            openWin("chars");
            var index = CHARS.findIndex(function (char) { return char.name === name; });
            var picker = document.querySelector("#win-chars .chars-picker");
            var tile = picker && picker.querySelector('[aria-controls="chars-detail-' + index + '"]');
            if (!tile) return;
            var game = tile.closest('[role="tabpanel"]');
            selectCharGame(picker.querySelector("#" + game.getAttribute("aria-labelledby")));
            showCharSettings(tile, index);
            picker.closest(".win-scroll").scrollTop = 0;
        });
    };

    window.buildChars = function () {
        var games = new Map();
        CHARS.forEach(function (char, i) {
            var game = char.game || GAMES[char.name] || "Other";
            if (!games.has(game)) games.set(game, []);
            games.get(game).push('<button type="button" class="chars-tile chars-btn" aria-controls="chars-detail-' + i +
                '" onclick="showCharSettings(this,' + i + ')"><span class="chars-icon" aria-hidden="true">' +
                iconHtml(char) + '</span>' + char.name + '</button>');
        });
        var names = Array.from(games.keys()).sort(function (a, b) {
            return a.localeCompare(b);
        });
        var tabs = names.map(function (game, i) {
            return '<button type="button" class="chars-btn chars-game-tab" role="tab" id="chars-game-tab-' + i +
                '" aria-controls="chars-game-panel-' + i + '" aria-selected="' + (i === 0) +
                '" tabindex="' + (i === 0 ? 0 : -1) + '" onclick="selectCharGame(this)">' + game + '</button>';
        }).join("");
        var roster = names.map(function (game, i) {
            return '<div class="chars-game-tiles" role="tabpanel" id="chars-game-panel-' + i +
                '" aria-labelledby="chars-game-tab-' + i + '"' + (i === 0 ? '' : ' hidden') + '>' +
                games.get(game).join("") + '</div>';
        }).join("");
        var panels = CHARS.map(function (char, i) {
            char.toggles = char.toggles || [];
            char.actions = char.actions || [];
            var rows = char.toggles.map(function (t) {
                return (
                    '<label class="chars-row">' +
                    '<input type="checkbox" name="' + t.key + '"' + (charOn(t.key) ? " checked" : "") +
                    " onchange=\"setChar('" + t.key + "', this.checked)\" />" +
                    "<span>" + t.label + "</span>" +
                    "</label>"
                );
            }).join("");
            var btns = char.actions.map(function (a) {
                return '<button class="chars-btn" onclick="if (typeof ' + a.fn + " === 'function') " + a.fn + '()">' + a.label + "</button>";
            }).join("");
            var opponents = CHARS.filter(function (other) { return other !== char && canCharDuel(other.name); }).map(function (other) {
                return '<option value="' + other.name + '">' + other.name + '</option>';
            }).join("");
            return (
                '<div class="chars-detail chars-card" id="chars-detail-' + i + '" hidden>' +
                '<button type="button" class="chars-back chars-btn" onclick="showCharSettings(this)">All chars</button>' +
                '<div class="chars-head"><span>' + char.name + '</span><span class="chars-btns">' + btns + "</span></div>" +
                (char.choices || []).map(choiceHtml).join("") +
                (char.specials ? specialsHtml(char.specials) : "") +
                (canCharDuel(char.name) ? '<form class="chars-duel chars-choice" onsubmit="startCharDuel(event, \'' + char.name + '\')">' +
                '<label>Opponent <select name="opponent" required><option value="">Choose a char</option>' +
                opponents + '</select></label><button class="chars-btn" type="submit">DUEL</button>' +
                '<div class="chars-duel-status chars-hint" role="status"></div></form>' : "") +
                (char.toggles.length > 2
                    ? '<details class="chars-more"><summary>SETTINGS</summary>' + rows + "</details>"
                    : rows) +
                "</div>"
            );
        }).join("");
        return '<div class="chars-picker"><div class="chars-roster">' +
            '<div class="chars-game-tabs" role="tablist" aria-label="Games" onkeydown="handleCharGameKeys(event)">' +
            tabs + '</div>' + roster + '</div>' + panels + '</div>';
    };
})();
