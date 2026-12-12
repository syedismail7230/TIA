/**
 * TIA Hero Koala — High-FPS Unmirrored 360° Polar Frame Scrubber
 * Uses 137 clean unmirrored frames (65,486 x 478, tile=137x1) generated via
 * FFmpeg minterpolate (60fps optical flow) across 8 compass rays anchored at
 * Center Idle (Frame 0), with zero horizontal mirroring and zero blinks.
 * Performs exact bilinear ray + sub-frame blending at monitor refresh FPS
 * (60-144Hz rAF) with smooth easing back to Center Idle on pointer leave.
 */
(function (global) {
  'use strict';

  var TWO_PI = Math.PI * 2;
  var SECTOR_RAD = Math.PI / 4; // 8 compass rays (45 deg apart)
  var FRAME_SIZE = 478;
  var STEPS_PER_RAY = 17;

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  function smoothstep(t) {
    var x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  }

  function frameForRayStep(rayIdx, step) {
    if (step <= 0) return 0;
    return 1 + rayIdx * STEPS_PER_RAY + (step - 1);
  }

  function createHeroKoalaTracker(options) {
    var stageEl = options && options.stageEl;
    var canvasEl = options && options.canvasEl;
    var fallbackImgEl = options && options.fallbackImgEl;
    var spriteUrl = (options && options.spriteUrl) || '/hero-koala-sprite.jpg?v=2';

    if (!stageEl || !canvasEl) {
      return { destroy: function () {} };
    }

    var ctx = canvasEl.getContext('2d');
    if (!ctx) {
      return { destroy: function () {} };
    }

    // Offscreen 1-frame scratch canvas for exact bilinear ray blending
    var blendCanvas = document.createElement('canvas');
    blendCanvas.width = FRAME_SIZE;
    blendCanvas.height = FRAME_SIZE;
    var blendCtx = blendCanvas.getContext('2d');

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
      var displayW = Math.max(280, Math.round(rect.width || 540));
      var displayH = Math.max(280, Math.round(rect.height || 540));
      var targetW = Math.round(displayW * dpr);
      var targetH = Math.round(displayH * dpr);

      if (canvasEl.width !== targetW || canvasEl.height !== targetH) {
        canvasEl.width = targetW;
        canvasEl.height = targetH;
        lastRenderedKey = '';
      }
    }

    function drawSubFramePair(targetCtx, w, h, frameA, frameB, frac) {
      targetCtx.imageSmoothingEnabled = true;
      targetCtx.imageSmoothingQuality = 'high';
      targetCtx.globalAlpha = 1;
      targetCtx.clearRect(0, 0, w, h);
      targetCtx.drawImage(
        spriteImg,
        frameA * FRAME_SIZE,
        0,
        FRAME_SIZE,
        FRAME_SIZE,
        0,
        0,
        w,
        h
      );
      if (frameB !== frameA && frac > 0.01) {
        targetCtx.globalAlpha = frac;
        targetCtx.drawImage(
          spriteImg,
          frameB * FRAME_SIZE,
          0,
          FRAME_SIZE,
          FRAME_SIZE,
          0,
          0,
          w,
          h
        );
        targetCtx.globalAlpha = 1;
      }
    }

    function renderPoseFromVector(nx, ny) {
      if (!spriteReady || !ctx) return;

      var cw = canvasEl.width;
      var ch = canvasEl.height;
      var r = clamp(Math.hypot(nx, ny), 0, 1);

      if (r < 0.015) {
        if (lastRenderedKey === 'IDLE') return;
        lastRenderedKey = 'IDLE';
        drawSubFramePair(ctx, cw, ch, 0, 0, 0);
        return;
      }

      // Compute exact 360-degree clockwise sector index:
      // 0: RIGHT (+X), 1: DOWN_RIGHT, 2: DOWN (+Y), 3: DOWN_LEFT,
      // 4: LEFT (-X), 5: UP_LEFT, 6: UP (-Y), 7: UP_RIGHT
      var theta = Math.atan2(ny, nx);
      if (theta < 0) theta += TWO_PI;

      var sectorFloat = theta / SECTOR_RAD;
      var rayA = Math.floor(sectorFloat) % 8;
      var rayB = (rayA + 1) % 8;
      var rawAngBlend = sectorFloat - Math.floor(sectorFloat);
      var angBlend = smoothstep(rawAngBlend);

      var floatStep = r * STEPS_PER_RAY;
      var stepLo = Math.floor(floatStep);
      var stepHi = Math.min(STEPS_PER_RAY, stepLo + 1);
      var radFrac = floatStep - stepLo;

      var fA0 = frameForRayStep(rayA, stepLo);
      var fA1 = frameForRayStep(rayA, stepHi);
      var fB0 = frameForRayStep(rayB, stepLo);
      var fB1 = frameForRayStep(rayB, stepHi);

      var key =
        rayA +
        ':' +
        rayB +
        ':' +
        Math.round(floatStep * 32) +
        ':' +
        Math.round(angBlend * 32);
      if (key === lastRenderedKey) return;
      lastRenderedKey = key;

      if (angBlend <= 0.015 || !blendCtx) {
        drawSubFramePair(ctx, cw, ch, fA0, fA1, radFrac);
        return;
      }
      if (angBlend >= 0.985) {
        drawSubFramePair(ctx, cw, ch, fB0, fB1, radFrac);
        return;
      }

      // Exact bilinear composition: (1 - angBlend) * mixA + angBlend * mixB
      drawSubFramePair(ctx, cw, ch, fA0, fA1, radFrac);
      drawSubFramePair(blendCtx, FRAME_SIZE, FRAME_SIZE, fB0, fB1, radFrac);
      ctx.globalAlpha = angBlend;
      ctx.drawImage(blendCanvas, 0, 0, FRAME_SIZE, FRAME_SIZE, 0, 0, cw, ch);
      ctx.globalAlpha = 1;
    }

    function updateTargetFromPointer(clientX, clientY) {
      var stageRect = stageEl.getBoundingClientRect();
      var zoneRect = zoneEl.getBoundingClientRect();
      if (!stageRect.width || !zoneRect.height) return;

      if (clientY > zoneRect.bottom + 140) {
        if (isPointerActive) resetToIdle();
        return;
      }

      var centerX = stageRect.left + stageRect.width * 0.5;
      var centerY = stageRect.top + stageRect.height * 0.44;

      var spanX = clamp(global.innerWidth * 0.34, 210, 460);
      var spanY = clamp(stageRect.height * 0.58, 170, 320);

      var nx = (clientX - centerX) / spanX;
      var ny = (clientY - centerY) / spanY;
      var mag = Math.hypot(nx, ny);
      if (mag > 1) {
        nx /= mag;
        ny /= mag;
      }

      isPointerActive = true;
      if (mag < 0.025) {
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

      // High-FPS snappy active tracking and gentle eased return to center idle
      var followSpeed = isPointerActive ? 16.0 : 4.5;
      var factor = 1 - Math.exp(-followSpeed * dt);

      curX += (targetX - curX) * factor;
      curY += (targetY - curY) * factor;

      renderPoseFromVector(curX, curY);

      if (Math.hypot(targetX - curX, targetY - curY) > 0.0015) {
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
