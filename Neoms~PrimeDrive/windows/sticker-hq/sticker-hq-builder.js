/* ============================================================
   STICKER HQ — BUILDER
============================================================ */
(function () {
    window.buildSticker = function () {
        return (
            '<div class="poke-wrap" style="margin:-12px;">' +
            '<div style="background:rgba(0,15,50,.65);border-bottom:1px solid var(--panel-border);padding:10px 14px;display:flex;justify-content:space-between;align-items:center;">' +
            '<span style="font-size:10px;letter-spacing:2px;color:var(--accent-hi);">\u2726 STICKER.HQ</span>' +
            '<button class="copy-btn" style="color:var(--danger);border-color:var(--danger);font-size:7px;" id="sticker-clear-btn">CLEAR ALL</button>' +
            "</div>" +
            '<div class="poke-controls">' +
            '<input type="text" id="Poke-Search" class="poke-search" placeholder="NAME OR DEX #" autocomplete="off" spellcheck="false" />' +
            '<select id="Poke-Gen" class="poke-gen" title="Generation">' +
            '<option value="0">ALL GENS</option>' +
            ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"].map(function (n, i) {
                return '<option value="' + (i + 1) + '">GEN ' + n + "</option>";
            }).join("") +
            "</select>" +
            '<label class="poke-toggle"><input type="checkbox" id="Poke-Shiny" /> ✦ SHINY</label>' +
            '<label class="poke-toggle"><input type="checkbox" id="Poke-Back" /> BACK</label>' +
            "</div>" +
            '<p class="poke-hint" id="Poke-Status">Loading Pokédex…</p>' +
            '<div class="sticker-tray poke-grid" id="Sticker-Tray"></div>' +
            "</div>"
        );
    };
})();
