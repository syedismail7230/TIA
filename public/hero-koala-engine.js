/**
 * TIA Hero Koala — Vanilla JS Frame-Based Sprite Scrubber
 * Reads a 192-frame horizontal sprite sheet (192x1) assembled from HERO VIDEO TIA.mp4,
 * maps cursor position smoothly to directional head/eye poses, blends adjacent frames
 * via canvas sub-frame alpha interpolation, and glides gracefully back to the centered
 * idle pose when the pointer leaves the hero area.
 */
(function (global) {
  'use strict';

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  function createHeroKoalaTracker(options) {
    var stageEl = options && options.stageEl;
    var canvasEl = options && options.canvasEl;
    var fallbackImgEl = options && options.fallbackImgEl;
    var glowEl = options && options.glowEl;
    var spriteUrl = (options && options.spriteUrl) || '/hero-koala-sprite.jpg';

    if (!stageEl || !canvasEl) {
      return { destroy: function () {} };
    }

    var TOTAL_FRAMES = 192;
    var FRAME_W = 170;
    var FRAME_H = 170;
    var IDLE_FRAME = 92; // Dead-center smiling idle frame

    var ctx = canvasEl.getContext('2d');
    if (!ctx) {
      return { destroy: function () {} };
    }

    var spriteImg = new Image();
    spriteImg.decoding = 'async';

    var spriteReady = false;
    var destroyed = false;
    var rafId = null;
    var lastTime = 0;

    var currentFrame = IDLE_FRAME;
    var targetFrame = IDLE_FRAME;
    var isPointerInside = false;

    // Subtle ambient glow offset following cursor (pixels)
    var currentGlowX = 0;
    var currentGlowY = 0;
    var targetGlowX = 0;
    var targetGlowY = 0;

    var lastRenderedA = -1;
    var lastRenderedB = -1;
    var lastRenderedAlpha = -1;

    var zoneEl = stageEl.closest('[data-koala-zone="true"]') || stageEl.parentElement || stageEl;
    var reducedMotionQuery =
      typeof global.matchMedia === 'function'
        ? global.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    function syncCanvasResolution() {
      var rect = stageEl.getBoundingClientRect();
      var dpr = Math.min(global.devicePixelRatio || 1, 2);
      var displayW = Math.max(240, Math.round(rect.width || 460));
      var displayH = Math.max(240, Math.round(rect.height || 460));
      var targetW = Math.round(displayW * dpr);
      var targetH = Math.round(displayH * dpr);

      if (canvasEl.width !== targetW || canvasEl.height !== targetH) {
        canvasEl.width = targetW;
        canvasEl.height = targetH;
        lastRenderedA = -1; // Force redraw on resize
      }
    }

    function drawInterpolatedFrame(floatFrame) {
      if (!spriteReady || !ctx) return;

      var clamped = clamp(floatFrame, 0, TOTAL_FRAMES - 1);
      var frameA = Math.floor(clamped);
      var frameB = Math.min(TOTAL_FRAMES - 1, frameA + 1);
      var frac = clamped - frameA;

      // Quantize sub-frame alpha to avoid redundant repaints when settled
      var quantizedAlpha = Math.round(frac * 20) / 20;
      if (
        frameA === lastRenderedA &&
        frameB === lastRenderedB &&
        quantizedAlpha === lastRenderedAlpha
      ) {
        return;
      }

      var cw = canvasEl.width;
      var ch = canvasEl.height;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.clearRect(0, 0, cw, ch);

      ctx.globalAlpha = 1;
      ctx.drawImage(
        spriteImg,
        frameA * FRAME_W,
        0,
        FRAME_W,
        FRAME_H,
        0,
        0,
        cw,
        ch
      );

      if (frameB !== frameA && quantizedAlpha > 0.04) {
        ctx.globalAlpha = quantizedAlpha;
        ctx.drawImage(
          spriteImg,
          frameB * FRAME_W,
          0,
          FRAME_W,
          FRAME_H,
          0,
          0,
          cw,
          ch
        );
        ctx.globalAlpha = 1;
      }

      lastRenderedA = frameA;
      lastRenderedB = frameB;
      lastRenderedAlpha = quantizedAlpha;
    }

    function mapCursorToFrame(clientX, clientY) {
      var stageRect = stageEl.getBoundingClientRect();
      var zoneRect = zoneEl.getBoundingClientRect();
      if (!stageRect.width || !zoneRect.width) return IDLE_FRAME;

      var centerX = stageRect.left + stageRect.width * 0.5;
      var centerY = stageRect.top + stageRect.height * 0.44;

      var spanLeft = Math.max(220, centerX - zoneRect.left);
      var spanRight = Math.max(220, zoneRect.right - centerX);
      var spanVert = Math.max(180, zoneRect.height * 0.5);

      var nx =
        clientX < centerX
          ? clamp((clientX - centerX) / spanLeft, -1, 0)
          : clamp((clientX - centerX) / spanRight, 0, 1);
      var ny = clamp((clientY - centerY) / spanVert, -1, 1);

      targetGlowX = nx * 18;
      targetGlowY = ny * 12;

      // Center deadzone keeps forward idle gaze steady
      var radialDist = Math.hypot(nx, ny);
      if (radialDist < 0.05) {
        return IDLE_FRAME;
      }

      // Directional frame mapping across the continuous 192-frame clip:
      //   92 -> 28  : smooth head turn left (and up-left ~44 when ny < 0)
      //   92 -> 112 : smooth tilt upward
      //   92 -> 136 : smooth head turn right / up-right
      //   136 -> 166: lower gaze toward down-right when cursor drops low
      if (nx < 0) {
        var leftStrength = Math.abs(nx);
        var leftSpan = ny < -0.15 ? 48 : 64; // 92 -> 44 (up-left) or 92 -> 28 (full left)
        return clamp(IDLE_FRAME - leftStrength * leftSpan, 28, IDLE_FRAME);
      }

      if (nx < 0.18 && ny < -0.12) {
        return clamp(IDLE_FRAME + Math.abs(ny) * 20, IDLE_FRAME, 112);
      }

      var rightReach = ny > 0.35 ? 44 + (ny - 0.35) * 44 : 44; // 92 -> 136..164
      return clamp(IDLE_FRAME + nx * rightReach, IDLE_FRAME, 166);
    }

    function scheduleTick() {
      if (destroyed || rafId !== null) return;
      lastTime = performance.now();
      rafId = global.requestAnimationFrame(tick);
    }

    function tick(now) {
      rafId = null;
      if (destroyed) return;

      var dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Faster responsive follow while hovering, smoother graceful deceleration back to idle
      var followSpeed = isPointerInside ? 10.5 : 4.2;
      var factor = 1 - Math.exp(-followSpeed * dt);

      currentFrame += (targetFrame - currentFrame) * factor;
      currentGlowX += (targetGlowX - currentGlowX) * factor;
      currentGlowY += (targetGlowY - currentGlowY) * factor;

      drawInterpolatedFrame(currentFrame);

      if (glowEl) {
        glowEl.style.transform =
          'translate3d(' +
          currentGlowX.toFixed(1) +
          'px, ' +
          currentGlowY.toFixed(1) +
          'px, 0)';
      }

      var frameDelta = Math.abs(targetFrame - currentFrame);
      var glowDelta =
        Math.abs(targetGlowX - currentGlowX) + Math.abs(targetGlowY - currentGlowY);

      if (frameDelta > 0.03 || glowDelta > 0.25) {
        rafId = global.requestAnimationFrame(tick);
      } else {
        currentFrame = targetFrame;
        drawInterpolatedFrame(currentFrame);
      }
    }

    function handlePointerMove(e) {
      if (destroyed || (reducedMotionQuery && reducedMotionQuery.matches)) return;
      isPointerInside = true;
      targetFrame = mapCursorToFrame(e.clientX, e.clientY);
      scheduleTick();
    }

    function handlePointerLeave() {
      if (destroyed) return;
      isPointerInside = false;
      targetFrame = IDLE_FRAME;
      targetGlowX = 0;
      targetGlowY = 0;
      scheduleTick();
    }

    function handleResize() {
      syncCanvasResolution();
      drawInterpolatedFrame(currentFrame);
    }

    syncCanvasResolution();

    spriteImg.onload = function () {
      if (destroyed) return;
      spriteReady = true;
      syncCanvasResolution();
      drawInterpolatedFrame(currentFrame);
      canvasEl.style.opacity = '1';
      if (fallbackImgEl) {
        fallbackImgEl.style.opacity = '0';
      }
    };

    spriteImg.src = spriteUrl;

    zoneEl.addEventListener('pointermove', handlePointerMove, { passive: true });
    zoneEl.addEventListener('pointerdown', handlePointerMove, { passive: true });
    zoneEl.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    zoneEl.addEventListener('pointercancel', handlePointerLeave, { passive: true });
    global.addEventListener('blur', handlePointerLeave, { passive: true });
    global.addEventListener('resize', handleResize, { passive: true });

    return {
      destroy: function () {
        destroyed = true;
        if (rafId !== null) {
          global.cancelAnimationFrame(rafId);
          rafId = null;
        }
        zoneEl.removeEventListener('pointermove', handlePointerMove);
        zoneEl.removeEventListener('pointerdown', handlePointerMove);
        zoneEl.removeEventListener('pointerleave', handlePointerLeave);
        zoneEl.removeEventListener('pointercancel', handlePointerLeave);
        global.removeEventListener('blur', handlePointerLeave);
        global.removeEventListener('resize', handleResize);
      },
    };
  }

  global.TIAHeroKoalaEngine = {
    create: createHeroKoalaTracker,
  };
})(window);
