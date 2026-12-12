/**
 * TIA Hero Koala — Unmirrored High-FPS Vanilla JS Frame Scrubber
 * Uses all 192 genuine unmirrored frames (65,280 x 340, tile=192x1) extracted
 * via FFmpeg from HERO VIDEO TIA.mp4 (zero horizontal mirroring).
 * Scrubs continuously at native monitor FPS (60-144fps rAF) with sub-frame alpha
 * blending and smooth easing back to centered idle frame 92 on pointer leave.
 */
(function (global) {
  'use strict';

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  function rangeSeq(start, end, step) {
    var out = [];
    if (step > 0) {
      for (var i = start; i <= end; i += step) out.push(i);
    } else {
      for (var j = start; j >= end; j += step) out.push(j);
    }
    return out;
  }

  function createHeroKoalaTracker(options) {
    var stageEl = options && options.stageEl;
    var canvasEl = options && options.canvasEl;
    var fallbackImgEl = options && options.fallbackImgEl;
    var spriteUrl = (options && options.spriteUrl) || '/hero-koala-sprite.jpg';

    if (!stageEl || !canvasEl) {
      return { destroy: function () {} };
    }

    var FRAME_SIZE = 340;
    var IDLE_FRAME = 92;

    // Genuine non-blink pose arcs directly from the 192-frame clip (ZERO mirroring):
    // Left: 92 (center) -> 56 (full left) -> 44 (up-left)
    var LEFT_SEQ = rangeSeq(92, 44, -1); // len 49 (0..36 = center->left, 36..48 = left->up-left)
    // Up: 92 (center) -> 112 (straight up)
    var UP_SEQ = rangeSeq(92, 112, 1); // len 21
    // Right-Up / Right: 92..106 then 121..145 (clean bridge skipping blink 107..120), plus 153..158 right smile
    var RIGHT_UP_SEQ = rangeSeq(92, 106, 1).concat(rangeSeq(121, 147, 1)); // len 42
    // Down / Down-Right: 191..175 then 167..153 (skipping blink 168..174)
    var DOWN_RIGHT_SEQ = rangeSeq(191, 175, -1).concat(rangeSeq(167, 153, -1)); // len 32 (idx 17..24 down, idx 25..31 down-right/right)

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

    var curX = 0;
    var curY = 0;
    var targetX = 0;
    var targetY = 0;
    var isPointerActive = false;

    var lastRenderedKey = '';

    var zoneEl = stageEl.closest('[data-koala-zone="true"]') || stageEl.parentElement || stageEl;
    var reducedMotionQuery =
      typeof global.matchMedia === 'function'
        ? global.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    function syncCanvasResolution() {
      var rect = stageEl.getBoundingClientRect();
      var dpr = Math.min(global.devicePixelRatio || 1, 2);
      var displayW = Math.max(280, Math.round(rect.width || 520));
      var displayH = Math.max(280, Math.round(rect.height || 520));
      var targetW = Math.round(displayW * dpr);
      var targetH = Math.round(displayH * dpr);

      if (canvasEl.width !== targetW || canvasEl.height !== targetH) {
        canvasEl.width = targetW;
        canvasEl.height = targetH;
        lastRenderedKey = '';
      }
    }

    function drawFrameBlend(frameA, frameB, frac) {
      if (!spriteReady || !ctx) return;

      // High-precision key (60+ sub-steps between frames) so 120fps rAF stays silky
      var key = frameA + ':' + frameB + ':' + Math.round(frac * 64);
      if (key === lastRenderedKey) return;
      lastRenderedKey = key;

      var cw = canvasEl.width;
      var ch = canvasEl.height;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.clearRect(0, 0, cw, ch);

      ctx.globalAlpha = 1;
      ctx.drawImage(
        spriteImg,
        frameA * FRAME_SIZE,
        0,
        FRAME_SIZE,
        FRAME_SIZE,
        0,
        0,
        cw,
        ch
      );

      if (frameB !== frameA && frac > 0.015) {
        ctx.globalAlpha = frac;
        ctx.drawImage(
          spriteImg,
          frameB * FRAME_SIZE,
          0,
          FRAME_SIZE,
          FRAME_SIZE,
          0,
          0,
          cw,
          ch
        );
        ctx.globalAlpha = 1;
      }
    }

    function sampleSequence(seq, floatIndex) {
      var clamped = clamp(floatIndex, 0, seq.length - 1);
      var iA = Math.floor(clamped);
      var iB = Math.min(seq.length - 1, iA + 1);
      drawFrameBlend(seq[iA], seq[iB], clamped - iA);
    }

    function renderPoseFromVector(nx, ny) {
      var radial = Math.hypot(nx, ny);
      if (radial < 0.025) {
        drawFrameBlend(IDLE_FRAME, IDLE_FRAME, 0);
        return;
      }

      // 1) Left quadrant (nx < 0): 100% continuous non-blink Left / Up-Left arc
      if (nx < 0) {
        var leftStrength = Math.min(1, Math.hypot(nx, Math.max(0, -ny) * 0.45));
        // Base left horizon ends at index 36 (frame 56), rises to index 48 (frame 44) as cursor goes up-left
        var upBias = ny < -0.1 ? clamp((-ny - 0.1) / 0.9, 0, 1) : 0;
        var maxIdx = 36 + upBias * 12;
        sampleSequence(LEFT_SEQ, leftStrength * maxIdx);
        return;
      }

      // 2) Straight Up / Upper-Right (nx >= 0, ny <= 0.18)
      if (ny <= 0.18) {
        // When near center horizontally and pointing up, smoothly stay on UP_SEQ (92..112);
        // as nx moves right, smoothly extend into RIGHT_UP_SEQ (121..147)
        if (nx < 0.22 && ny < -0.15) {
          var upAmt = clamp(Math.abs(ny), 0, 1);
          sampleSequence(UP_SEQ, upAmt * (UP_SEQ.length - 1));
          return;
        }
        var rightStrength = Math.min(1, Math.hypot(nx, Math.max(0, -ny) * 0.35));
        sampleSequence(RIGHT_UP_SEQ, rightStrength * (RIGHT_UP_SEQ.length - 1));
        return;
      }

      // 3) Lower / Down-Right (nx >= 0, ny > 0.18)
      var downStrength = Math.min(1, Math.hypot(nx * 0.75, ny));
      // Down stops near index 24 (frame 160) straight down, or extends to 31 (frame 153) down-right
      var rightBias = clamp(nx / 0.75, 0, 1);
      var maxDownIdx = 24 + rightBias * (DOWN_RIGHT_SEQ.length - 1 - 24);
      sampleSequence(DOWN_RIGHT_SEQ, downStrength * maxDownIdx);
    }

    function updateTargetFromPointer(clientX, clientY) {
      var stageRect = stageEl.getBoundingClientRect();
      var zoneRect = zoneEl.getBoundingClientRect();
      if (!stageRect.width || !zoneRect.height) return;

      if (clientY > zoneRect.bottom + 120) {
        if (isPointerActive) resetToIdle();
        return;
      }

      var centerX = stageRect.left + stageRect.width * 0.5;
      var centerY = stageRect.top + stageRect.height * 0.45;

      var spanX = Math.max(220, global.innerWidth * 0.42);
      var spanY = Math.max(180, stageRect.height * 0.6);

      var nx = clamp((clientX - centerX) / spanX, -1, 1);
      var ny = clamp((clientY - centerY) / spanY, -1, 1);

      isPointerActive = true;
      if (Math.hypot(nx, ny) < 0.03) {
        targetX = 0;
        targetY = 0;
      } else {
        targetX = nx;
        targetY = ny;
      }
      scheduleTick();
    }

    function resetToIdle() {
      if (destroyed) return;
      isPointerActive = false;
      targetX = 0;
      targetY = 0;
      scheduleTick();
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

      // High-FPS snappy active tracking (15) and silky deceleration to idle (5)
      var followSpeed = isPointerActive ? 15.0 : 5.0;
      var factor = 1 - Math.exp(-followSpeed * dt);

      curX += (targetX - curX) * factor;
      curY += (targetY - curY) * factor;

      renderPoseFromVector(curX, curY);

      if (Math.hypot(targetX - curX, targetY - curY) > 0.002) {
        rafId = global.requestAnimationFrame(tick);
      } else {
        curX = targetX;
        curY = targetY;
        renderPoseFromVector(curX, curY);
      }
    }

    function handlePointerMove(e) {
      if (destroyed || (reducedMotionQuery && reducedMotionQuery.matches)) return;
      updateTargetFromPointer(e.clientX, e.clientY);
    }

    function handleResize() {
      syncCanvasResolution();
      renderPoseFromVector(curX, curY);
    }

    syncCanvasResolution();

    spriteImg.onload = function () {
      if (destroyed) return;
      spriteReady = true;
      syncCanvasResolution();
      renderPoseFromVector(curX, curY);
      canvasEl.style.opacity = '1';
      if (fallbackImgEl) {
        fallbackImgEl.style.opacity = '0';
      }
    };

    spriteImg.src = spriteUrl;

    global.addEventListener('pointermove', handlePointerMove, { passive: true });
    global.addEventListener('pointerdown', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', resetToIdle, { passive: true });
    zoneEl.addEventListener('pointercancel', resetToIdle, { passive: true });
    global.addEventListener('blur', resetToIdle, { passive: true });
    global.addEventListener('resize', handleResize, { passive: true });

    return {
      destroy: function () {
        destroyed = true;
        if (rafId !== null) {
          global.cancelAnimationFrame(rafId);
          rafId = null;
        }
        global.removeEventListener('pointermove', handlePointerMove);
        global.removeEventListener('pointerdown', handlePointerMove);
        document.removeEventListener('mouseleave', resetToIdle);
        zoneEl.removeEventListener('pointercancel', resetToIdle);
        global.removeEventListener('blur', resetToIdle);
        global.removeEventListener('resize', handleResize);
      },
    };
  }

  global.TIAHeroKoalaEngine = {
    create: createHeroKoalaTracker,
  };
})(window);
