/* ============================================================
   NEOMIX PLAYER
============================================================ */
var NEOMIX_ICON_PATH = "Neoms~Universal-Fonts+Images/Icons/Neomix/";

var NEOMIX_PLAYLISTS = {
  "NeoMsMix-Main": "PLV-phDrTzbSXqxdDXn9itq4bwt9bgER2g",
  SinisterMinds: "PLV-phDrTzbSVxpmsO9HWTPFftu6ooZaTS",
  "SinisterMinds (intr)": "PLV-phDrTzbSXwjyUEUYEaFUf6wtXT7ilE",
  "NeoMsMix-Rewrite": "PLV-phDrTzbSWafn5ZpEx77GgO5adfZgRf"
};

/* By-ID lookup. Highest priority. */
var NEOMIX_QUEUE_NAMES_BY_ID = {
  /* NeoMsMix-Main */
  "iQ6CMErt3p8": "Green Hills",
  "W70JIVkhMP0": "Angel Island",
  "SPNkwlMq8uQ": "Path Chooser",
  "ziTN-VI_tEk": "Metallic Madness \"P\" Mix",
  "Z8xmH3KvAlE": "Metallic Madness \"B\" Mix",
  "9JJacGpS3kE": "Dead or Alive (Remake)",

  /* SinisterMinds */
  "fsmOSNoCluk": "Lord X - Welcome Home",
  "2SwjYXVA-bs": "Lord X - I Miss The Quiet",
  "C55x91kfpO0": "Lord X - You Must Answer",
  "T1UmfI7yo6k": "Lord X ft. Majin - Minds",
  "MGZwAMbrPow": "Lord X - Big Misser",
  "uVrQ_5ySse8": "Lord X ft. Bendo - I Did That",
  "iNiU6ObaOjg": "Lord X ft. Redglove - Meatshow",
  "TpAK7ESNgtA": "Lord X ft. Miss Halloween - Beauty",
  "RF0dG9OWUgc": "Lord X - Scars",
  "e7Xtb9M5WhA": "Lord X - The Fire Rises",
  "9qtrMpyRWpM": "Majin ft. Boundless A. Games - Sinister",
  "u23qTvV0KV8": "Lord X ft. Español - Feel That Dread?",
  "ytFANKi2Y54": "2011X - RUNAWAY",
  "NOKM37j9Ut8": "Lord X ft. Redglove, Deutsch - Red-Handed",
  "7uVckZRf2RE": "Lord X - One Last Ask",
  "gJMtNR-ke0I": "Lord X - Don't Come Back.",

  /* NeoMsMix-Rewrite */
  "xqaLMilTmw4": "Thriller Gen Encore - Revisualized",
  "udYI7udeoMg": "Pareidolia",
  "OLldgqBmAtc": "Satanic Panic",
  "P_6CgWybgzc": "Path Chooser Reprise",
  "8-QUdfUDfEU": "Thriller Gen (Instrumental)",
  "8ZK56BL2Fus": "Trinity Encore (Instrumental)",
  "9wDadvu2uPg": "Trinity (Instrumental)"
};


var NEOMIX_QUEUE_NAMES = {
  "NeoMsMix-Main": [
  
  ],
  SinisterMinds: [
    //
  ],
  "SinisterMinds (intr)": [
    //
  ],
  "NeoMsMix-Rewrite": [
    //
  ]
};

var neomixYtPlayer = null;
var neomixYtReady = false;
var neomixIsSeeking = false;
var neomixIsVolSliding = false;
var neomixSavedVol = 50;
var neomixIsMuted = false;
var neomixIsVideoOn = false;
var neomixIsShuffleOn = false;
var neomixCurrentPl = "NeoMsMix-Main";
var neomixStatusInterval = null;
var neomixLastPlIdx = -1;
var neomixLastVid = null;

/* ---- helpers ---- */
function neomixFmtTime(s) {
  if (!s || isNaN(s)) return "0:00";
  var m = Math.floor(s / 60),
    sec = Math.floor(s % 60);
  return m + ":" + (sec < 10 ? "0" : "") + sec;
}

/* ---- Learned queue names ---- */
var NEOMIX_LEARNED_KEY = "neomix_learned_titles_v1";
var neomixLearned = (function () {
  try {
    return JSON.parse(localStorage.getItem(NEOMIX_LEARNED_KEY) || "{}");
  } catch (e) {
    return {};
  }
})();
function neomixLearnTitle(videoId, title) {
  if (!videoId || !title || neomixLearned[videoId] === title) return;
  neomixLearned[videoId] = title;
  try {
    localStorage.setItem(NEOMIX_LEARNED_KEY, JSON.stringify(neomixLearned));
  } catch (e) {}
  neomixRenderQueue();
}

function neomixNowPlaying() {
  if (!neomixYtPlayer || !neomixYtPlayer.getVideoData) return null;
  var pl = neomixYtPlayer.getPlaylist && neomixYtPlayer.getPlaylist();
  var idx = neomixYtPlayer.getPlaylistIndex ? neomixYtPlayer.getPlaylistIndex() : -1;
  var data = neomixYtPlayer.getVideoData() || {};
  var id = pl && pl[idx] ? pl[idx] : data.video_id;
  var ytTitle = data.video_id === id ? data.title : "";
  var name = neomixQueueName(neomixCurrentPl, idx, id) || ytTitle || (id ? "Track " + (idx + 1) : "");
  return { id: id, name: name, ytTitle: ytTitle };
}

function neomixUpdateSong() {
  var now = neomixNowPlaying();
  if (!now) return;
  var nameEl = document.getElementById("neomix-song-name");
  if (!nameEl) return;
  var full = now.name || "READY";

  var textEl = nameEl.querySelector(".nm-title-text");
  if (!textEl) {
    nameEl.innerHTML = '<span class="nm-title-text"></span>';
    textEl = nameEl.firstChild;
  }
  textEl.textContent = full;
  nameEl.title = full;

  var shift = textEl.scrollWidth - textEl.clientWidth;
  nameEl.classList.toggle("overflows", shift > 0);
  nameEl.style.setProperty("--nm-shift", shift + "px");
  nameEl.style.setProperty("--nm-shift-time", Math.max(1.5, shift / 40) + "s");

  if (now.id && now.ytTitle) neomixLearnTitle(now.id, now.ytTitle);
}

function neomixSetPlayImg(btn, playing) {
  if (!btn) return;
  var img = btn.querySelector("img");
  if (!img) return;
  img.src = NEOMIX_ICON_PATH + (playing ? "pause.png" : "play.png");
  img.alt = playing ? "Pause" : "Play";
}

function neomixQueueName(playlistKey, idx, videoId) {
  if (videoId && NEOMIX_QUEUE_NAMES_BY_ID[videoId]) {
    return NEOMIX_QUEUE_NAMES_BY_ID[videoId];
  }
  var arr = NEOMIX_QUEUE_NAMES[playlistKey];
  if (arr && arr.length) {
    var name = arr[idx];
    if (typeof name === "string" && name) return name;
  }
  if (videoId && neomixLearned[videoId]) return neomixLearned[videoId];
  return "";
}

/* ---- STUDIO DECK: render the playlist queue into #neomix-rail-list ---- */
function neomixRenderQueue() {
  var list = document.getElementById("neomix-rail-list");
  if (!list || !neomixYtPlayer || !neomixYtPlayer.getPlaylist) return;
  var pl = neomixYtPlayer.getPlaylist();
  if (!pl || !pl.length) return;

  var idx = neomixYtPlayer.getPlaylistIndex();

  var html = '<div class="rail-list-title">// QUEUE</div>';
  for (var i = 0; i < pl.length; i++) {
    var active = i === idx;
    var num = active ? "\u25B6" : (i + 1 < 10 ? "0" : "") + (i + 1);
    var videoId = pl[i];
    var name = neomixQueueName(neomixCurrentPl, i, videoId) || "Track " + (i + 1);
    html +=
      '<div class="rail-track' +
      (active ? " active" : "") +
      '" data-idx="' +
      i +
      '">' +
      '<span class="rail-track-num">' +
      num +
      "</span>" +
      '<span class="rail-track-name">' +
      neomixEsc(name) +
      "</span>" +
      "</div>";
  }
  list.innerHTML = html;

  var rows = list.querySelectorAll(".rail-track");
  for (var j = 0; j < rows.length; j++) {
    rows[j].addEventListener("click", function () {
      var i = parseInt(this.getAttribute("data-idx"), 10);
      if (!isNaN(i) && neomixYtPlayer && neomixYtPlayer.playVideoAt) {
        neomixYtPlayer.playVideoAt(i);
      }
    });
  }
}

function neomixSetFill(range) {
  if (!range) return;
  var min = parseFloat(range.min) || 0;
  var max = parseFloat(range.max) || 100;
  var pct = max > min ? ((parseFloat(range.value) - min) / (max - min)) * 100 : 0;
  range.style.setProperty("--pct", Math.max(0, Math.min(100, pct)).toFixed(1) + "%");
}

function neomixEsc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function neomixUpdateStatus() {
  if (!neomixYtPlayer || !neomixYtPlayer.getPlayerState) return;
  var state = neomixYtPlayer.getPlayerState();
  var subEl = document.getElementById("neomix-song-sub");
  var seek = document.getElementById("neomix-seek-bar");
  var tCur = document.getElementById("neomix-time-cur");
  var tDur = document.getElementById("neomix-time-dur");
  var info = document.getElementById("neomix-track-info");
  var play = document.getElementById("neomix-play");
  var cur = neomixYtPlayer.getCurrentTime() || 0;
  var dur = neomixYtPlayer.getDuration() || 0;

  if (seek) {
    seek.max = dur || 100;
    if (!neomixIsSeeking) seek.value = cur;
    neomixSetFill(seek);
  }
  if (!neomixIsVolSliding) {
    var vb = document.getElementById("neomix-vol-bar");
    if (vb && neomixYtPlayer.getVolume) {
      vb.value = neomixYtPlayer.getVolume();
      neomixSetFill(vb);
    }
  }
  if (tCur) tCur.textContent = neomixFmtTime(cur);
  if (tDur) tDur.textContent = neomixFmtTime(dur);
  var pl = neomixYtPlayer.getPlaylist && neomixYtPlayer.getPlaylist();
  var idx = neomixYtPlayer.getPlaylistIndex && neomixYtPlayer.getPlaylistIndex();
  if (info && pl) info.textContent = idx + 1 + " / " + pl.length;

  var ss =
    state === -1
      ? "Stopped"
      : state === 0
        ? "Ended"
        : state === 1
          ? "Playing"
          : state === 2
            ? "Paused"
            : state === 3
              ? "Loading..."
              : state === 5
                ? "Cued"
                : "Standby";
  if (subEl) {
    subEl.textContent = ss + (pl ? " · " + (idx + 1) + "/" + pl.length : "");
    subEl.className = state === 2 ? "neomix-blink" : "";
  }
  var playerEl = document.getElementById("neomix-player");
  if (playerEl) playerEl.classList.toggle("paused", state !== 1);

  if (play) neomixSetPlayImg(play, state === 1);

  var vid = pl && pl[idx];
  if (idx !== neomixLastPlIdx || vid !== neomixLastVid) {
    neomixLastPlIdx = idx;
    neomixLastVid = vid;
    neomixRenderQueue();
    neomixUpdateSong();
  }
}

function neomixLoadPlaylist(key) {
  if (!neomixYtPlayer || !neomixYtReady) return;
  neomixCurrentPl = key;
  neomixYtPlayer.stopVideo();
  neomixYtPlayer.loadPlaylist({ list: NEOMIX_PLAYLISTS[key], listType: "playlist" });
  if (neomixIsShuffleOn) neomixYtPlayer.setShuffle(true);

  neomixLastPlIdx = -1;
  neomixLastVid = null;
}

/* ---- VIDEO TOGGLE: move the iframe between hidden and visible containers ---- */
function neomixApplyVideoMode() {
  var hiddenHost = document.getElementById("neomix-yt-hidden");
  var visibleHost = document.getElementById("neomix-yt-target");
  var displayWrap = document.getElementById("neomix-display");
  var playerEl = document.getElementById("neomix-player");
  if (playerEl) playerEl.classList.toggle("video-on", neomixIsVideoOn);
  var iframe = hiddenHost ? hiddenHost.querySelector("iframe") : null;
  if (!iframe) iframe = visibleHost ? visibleHost.querySelector("iframe") : null;
  if (!iframe) return;

  if (neomixIsVideoOn && visibleHost) {
    if (iframe.parentElement !== visibleHost) visibleHost.appendChild(iframe);
    iframe.style.cssText = "width:100%;height:100%;border:0;display:block;";
    if (displayWrap) displayWrap.style.display = "block";
  } else if (hiddenHost) {
    if (iframe.parentElement !== hiddenHost) hiddenHost.appendChild(iframe);
    iframe.style.cssText = "width:1px;height:1px;border:0;display:block;";
  }
}

/* ---- YouTube IFrame API callback ---- */
window.onYouTubeIframeAPIReady = function () {
  neomixYtReady = true;
  var host = document.getElementById("neomix-yt-hidden");
  if (!host) {
    host = document.createElement("div");
    host.id = "neomix-yt-hidden";
    host.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;overflow:hidden;";
    document.body.appendChild(host);
  }
  var slot = document.createElement("div");
  host.appendChild(slot);

  neomixYtPlayer = new YT.Player(slot, {
    height: "1",
    width: "1",
    playerVars: { controls: 0, autoplay: 1, playsinline: 1, loop: 1, modestbranding: 1, rel: 0 },
    events: {
      onReady: function (e) {
        e.target.setVolume(50);
        e.target.setLoop(true);
        neomixLoadPlaylist(neomixCurrentPl);
        neomixApplyVideoMode();
      },
      onStateChange: function (e) {
        neomixUpdateSong();
        neomixUpdateStatus();
        if (e.data === YT.PlayerState.ENDED) {
          var pl = neomixYtPlayer.getPlaylist();
          var idx = neomixYtPlayer.getPlaylistIndex();
          if (pl && idx >= pl.length - 1) neomixYtPlayer.playVideoAt(0);
        }
        clearInterval(neomixStatusInterval);
        neomixStatusInterval = setInterval(neomixUpdateStatus, 500);

        if (e.data === 1 || e.data === 5) {
          var list = document.getElementById("neomix-rail-list");
          if (list && !list.querySelector(".rail-track")) neomixRenderQueue();
        }
      }
    }
  });
};

/* ---- Load YouTube IFrame API script ---- */
(function () {
  if (!document.getElementById("yt-iframe-api")) {
    var tag = document.createElement("script");
    tag.id = "yt-iframe-api";
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  }
})();

/* ---- Wire NeoMix window controls (called after window opens) ---- */
function initNeomixInWin() {
  setTimeout(function () {
    var playBtn = document.getElementById("neomix-play");
    if (!playBtn) return;
    var prevBtn = document.getElementById("neomix-prev");
    var stopBtn = document.getElementById("neomix-stop");
    var nextBtn = document.getElementById("neomix-next");
    var seekBar = document.getElementById("neomix-seek-bar");
    var volBar = document.getElementById("neomix-vol-bar");
    var muteBtn = document.getElementById("neomix-mute");
    var shufBtn = document.getElementById("neomix-shuffle");
    var vidBtn = document.getElementById("neomix-video-toggle");
    var plSel = document.getElementById("neomix-playlist-select");
    /* Studio Deck additions */
    var railToggle = document.getElementById("neomix-rail-toggle");
    var playerEl = document.getElementById("neomix-player");

    playBtn.addEventListener("click", function () {
      if (!neomixYtPlayer) return;
      neomixYtPlayer.getPlayerState() === 1 ? neomixYtPlayer.pauseVideo() : neomixYtPlayer.playVideo();
    });
    if (stopBtn)
      stopBtn.addEventListener("click", function () {
        if (neomixYtPlayer) neomixYtPlayer.stopVideo();
      });
    if (prevBtn)
      prevBtn.addEventListener("click", function () {
        if (neomixYtPlayer) neomixYtPlayer.previousVideo();
      });
    if (nextBtn)
      nextBtn.addEventListener("click", function () {
        if (!neomixYtPlayer) return;
        var pl = neomixYtPlayer.getPlaylist && neomixYtPlayer.getPlaylist();
        var idx = neomixYtPlayer.getPlaylistIndex && neomixYtPlayer.getPlaylistIndex();
        if (pl && idx >= pl.length - 1) neomixYtPlayer.playVideoAt(0);
        else neomixYtPlayer.nextVideo();
      });
    if (seekBar) {
      seekBar.addEventListener("pointerdown", function () {
        neomixIsSeeking = true;
      });
      seekBar.addEventListener("input", function () {
        neomixSetFill(this);
        if (neomixYtPlayer) neomixYtPlayer.seekTo(parseFloat(this.value), true);
      });
      seekBar.addEventListener("pointerup", function () {
        neomixIsSeeking = false;
      });
    }
    if (volBar) {
      volBar.addEventListener("pointerdown", function () {
        neomixIsVolSliding = true;
      });
      volBar.addEventListener("input", function () {
        var v = parseInt(this.value, 10);
        neomixSetFill(this);
        if (neomixYtPlayer) neomixYtPlayer.setVolume(v);
        neomixIsMuted = v === 0;
        if (muteBtn) muteBtn.innerHTML = neomixIsMuted ? "&#128263;" : "&#128266;";
      });
      volBar.addEventListener("pointerup", function () {
        neomixIsVolSliding = false;
      });
    }
    if (muteBtn)
      muteBtn.addEventListener("click", function () {
        if (!neomixYtPlayer) return;
        if (neomixIsMuted) {
          neomixYtPlayer.setVolume(neomixSavedVol);
          if (volBar) volBar.value = neomixSavedVol;
          muteBtn.innerHTML = "&#128266;";
          neomixIsMuted = false;
        } else {
          neomixSavedVol = parseInt(volBar ? volBar.value : 50, 10) || 50;
          neomixYtPlayer.setVolume(0);
          if (volBar) volBar.value = 0;
          muteBtn.innerHTML = "&#128263;";
          neomixIsMuted = true;
        }
      });
    if (shufBtn)
      shufBtn.addEventListener("click", function () {
        neomixIsShuffleOn = !neomixIsShuffleOn;
        this.setAttribute("state", neomixIsShuffleOn ? "on" : "off");
        if (neomixYtPlayer) {
          neomixYtPlayer.setShuffle(neomixIsShuffleOn);
          if (neomixIsShuffleOn) neomixYtPlayer.nextVideo();
        }
      });
    if (vidBtn)
      vidBtn.addEventListener("click", function () {
        neomixIsVideoOn = !neomixIsVideoOn;
        this.setAttribute("state", neomixIsVideoOn ? "on" : "off");
        neomixApplyVideoMode();
      });
    if (plSel)
      plSel.addEventListener("change", function () {
        neomixLoadPlaylist(this.value);
      });

    if (railToggle && playerEl) {
      railToggle.addEventListener("click", function () {
        if (playerEl.offsetWidth < 560) playerEl.classList.toggle("rail-expanded");
        else playerEl.classList.toggle("rail-collapsed");
      });
      var railList = document.getElementById("neomix-rail-list");
      if (railList)
        railList.addEventListener("click", function (e) {
          if (e.target.closest(".rail-track")) playerEl.classList.remove("rail-expanded");
        });
    }

    if (plSel && neomixCurrentPl) plSel.value = neomixCurrentPl;

    if (vidBtn) vidBtn.setAttribute("state", neomixIsVideoOn ? "on" : "off");
    if (shufBtn) shufBtn.setAttribute("state", neomixIsShuffleOn ? "on" : "off");

    if (neomixIsVideoOn) neomixApplyVideoMode();

    neomixUpdateSong();
    neomixUpdateStatus();

    neomixRenderQueue();
  }, 300);
}

/* ---- Wire taskbar mini-player (called on DOMContentLoaded) ---- */
function initNeomixTaskbar() {
  var tbPlay = document.getElementById("tb-nm-play");
  var tbPrev = document.getElementById("tb-nm-prev");
  var tbNext = document.getElementById("tb-nm-next");
  var tbSeek = document.getElementById("tb-nm-seek");
  var tbVol = document.getElementById("tb-nm-vol");
  var tbTitle = document.getElementById("tb-neomix-title");
  var tbSub = document.getElementById("tb-neomix-sub");
  var tbSeeking = false;
  var tbVolSliding = false;

  function installImg(btn, file, alt) {
    if (!btn) return;
    btn.innerHTML =
      '<img src="' + NEOMIX_ICON_PATH + file + '" alt="' + alt + '" class="tb-nm-img" draggable="false"/>';
  }
  installImg(tbPrev, "prev.png", "Previous");
  installImg(tbNext, "next.png", "Next");
  installImg(tbPlay, "play.png", "Play");

  if (tbPrev)
    tbPrev.addEventListener("click", function () {
      if (neomixYtPlayer) neomixYtPlayer.previousVideo();
    });
  if (tbNext)
    tbNext.addEventListener("click", function () {
      if (!neomixYtPlayer) return;
      var pl = neomixYtPlayer.getPlaylist && neomixYtPlayer.getPlaylist();
      var idx = neomixYtPlayer.getPlaylistIndex && neomixYtPlayer.getPlaylistIndex();
      if (pl && idx >= pl.length - 1) neomixYtPlayer.playVideoAt(0);
      else neomixYtPlayer.nextVideo();
    });
  if (tbPlay)
    tbPlay.addEventListener("click", function () {
      if (!neomixYtPlayer) return;
      neomixYtPlayer.getPlayerState() === 1 ? neomixYtPlayer.pauseVideo() : neomixYtPlayer.playVideo();
    });
  if (tbSeek) {
    tbSeek.addEventListener("pointerdown", function () {
      tbSeeking = true;
    });
    tbSeek.addEventListener("input", function () {
      neomixSetFill(this);
      if (neomixYtPlayer) neomixYtPlayer.seekTo(parseFloat(this.value), true);
    });
    tbSeek.addEventListener("pointerup", function () {
      tbSeeking = false;
    });
  }
  if (tbVol) {
    tbVol.addEventListener("pointerdown", function () {
      tbVolSliding = true;
    });
    tbVol.addEventListener("input", function () {
      neomixSetFill(this);
      if (neomixYtPlayer) neomixYtPlayer.setVolume(parseInt(this.value, 10));
    });
    tbVol.addEventListener("pointerup", function () {
      tbVolSliding = false;
    });
  }
  neomixSetFill(tbSeek);
  neomixSetFill(tbVol);

  /* Sync mini-player every 500ms */
  setInterval(function () {
    if (!neomixYtPlayer || !neomixYtPlayer.getPlayerState) return;
    var state = neomixYtPlayer.getPlayerState();
    neomixSetPlayImg(tbPlay, state === 1);
    var dur = neomixYtPlayer.getDuration() || 0;
    var cur = neomixYtPlayer.getCurrentTime() || 0;
    if (tbSeek && !tbSeeking) {
      tbSeek.max = dur || 100;
      tbSeek.value = cur;
      neomixSetFill(tbSeek);
    }
    if (!neomixIsVolSliding && !tbVolSliding && tbVol && neomixYtPlayer.getVolume) {
      tbVol.value = neomixYtPlayer.getVolume();
      neomixSetFill(tbVol);
    }
    var now = neomixNowPlaying();
    if (tbTitle && now && now.name)
      tbTitle.textContent = now.name.length > 28 ? now.name.slice(0, 28) +"\u2026" : now.name;
    if (tbSub) tbSub.textContent = neomixFmtTime(cur) + " / " + neomixFmtTime(dur);
  }, 500);
}

document.addEventListener("DOMContentLoaded", initNeomixTaskbar);
