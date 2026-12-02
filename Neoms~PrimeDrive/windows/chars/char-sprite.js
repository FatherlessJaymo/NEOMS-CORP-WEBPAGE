/* ============================================================
   CHAR SPRITE — shared atlas renderer
============================================================ */
// Atlas format (from tools/sprites/hd-atlas.ps1 or map-atlas.ps1):
//   frames: { name: [x, y, w, h, anchorX, anchorY] }, anims: { name: { frames, fps, loop, face } }
// A sprite element is drawn so its anchor (feet / centre) sits at the element's parent origin.
(function () {
    window.CharSprite = function (atlas, opts) {
        opts = opts || {};
        var fxClass = opts.fxClass || "char-fx";
        var spriteClass = opts.spriteClass || "char-sprite";

        function draw(el, name, flip) {
            var f = atlas.frames[name];
            el.style.width = f[2] + "px";
            el.style.height = f[3] + "px";
            el.style.left = -f[4] + "px";
            el.style.top = -f[5] + "px";
            el.style.backgroundPosition = -f[0] + "px " + -f[1] + "px";
            el.style.transformOrigin = f[4] + "px " + f[5] + "px";
            el.style.transform = flip ? "scaleX(-1)" : "";
        }

        // Plays an animation on a sprite element; returns a stop() function.
        // o: { face (1 right / -1 left), reverse, fps, loop, done }
        function animate(el, name, o) {
            o = o || {};
            var a = atlas.anims[name];
            var frames = o.reverse ? a.frames.slice().reverse() : a.frames;
            var fps = o.fps || a.fps;
            var loop = o.loop != null ? o.loop : a.loop;
            var face = o.face || a.face;
            var i = 0, timer;
            (function step() {
                draw(el, frames[i], face !== a.face);
                i++;
                if (i >= frames.length) {
                    if (!loop) {
                        timer = null;
                        if (o.done) timer = setTimeout(o.done, 1000 / fps);
                        return;
                    }
                    i = 0;
                }
                timer = setTimeout(step, 1000 / fps);
            })();
            return function () { clearTimeout(timer); };
        }

        // One-shot effect at (x, y) inside parent; o: { src, face, loop, fps, done, className }
        function fx(parent, name, x, y, o) {
            o = o || {};
            var el = document.createElement("div");
            el.className = fxClass + (o.className ? " " + o.className : "");
            el.style.left = x + "px";
            el.style.top = y + "px";
            var s = document.createElement("div");
            s.className = spriteClass;
            s.style.backgroundImage = "url('" + (o.src || atlas.src) + "')";
            el.appendChild(s);
            parent.appendChild(el);
            var stop = animate(s, name, {
                face: o.face,
                loop: o.loop,
                fps: o.fps,
                done: function () {
                    el.remove();
                    if (o.done) o.done();
                }
            });
            el.kill = function () { stop(); el.remove(); };
            return el;
        }

        return { atlas: atlas, draw: draw, animate: animate, fx: fx };
    };
})();
