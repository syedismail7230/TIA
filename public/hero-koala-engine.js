/**
 * TIA Hero Koala — Native-HD Vanilla JS Frame Scrubber
 * Reads the 41-frame, native 620x620 (25,420x620) horizontal sprite sheet
 * assembled via FFmpeg from HERO VIDEO TIA.mp4:
 *   0..19 : Full Left -> Near-Center
 *   20    : Dead Center Idle
 *   21..40: Near-Center -> Full Right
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
    var spriteUrl = (options && options.spriteUrl) || '/hero-koala-sprite.jpg';

    if (!stageEl || !canvasEl) {
      return { destroy: function () {} };
    }

    var TOTAL_FRAMES = 41;
    var FRAME_SIZE = 620;
    var IDLE_FRAME = 20;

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
    var curTiltX = 0;
    var targetTiltX = 0;
    var isPointerActive = false;

    var lastFrameA = -1;
    var lastFrameB = -1;
    var lastAlpha = -1;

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
      // Keep canvas internal resolution at least native 620x620 on desktop for razor sharpness
      var targetW = Math.max(FRAME_SIZE, Math.round(displayW * dpr));
      var targetH = Math.max(FRAME_SIZE, Math.round(displayH * dpr));

      if (canvasEl.width !== targetW || canvasEl.height !== targetH) {
        canvasEl.width = targetW;
        canvasEl.height = targetH;
        lastFrameA = -1;
      }
    }

    function drawInterpolatedFrame(floatFrame) {
      if (!spriteReady || !ctx) return;

      var clamped = clamp(floatFrame, 0, TOTAL_FRAMES - 1);
      var frameA = Math.floor(clamped);
      var frameB = Math.min(TOTAL_FRAMES - 1, frameA + 1);
      var frac = clamped - frameA;

      var qAlpha = Math.round(frac * 16) / 16;
      if (frameA === lastFrameA && frameB === lastFrameB && qAlpha === lastAlpha) {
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
        frameA * FRAME_SIZE,
        0,
        FRAME_SIZE,
        FRAME_SIZE,
        0,
        0,
        cw,
        ch
      );

      if (frameB !== frameA && qAlpha > 0.05) {
        ctx.globalAlpha = qAlpha;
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

      lastFrameA = frameA;
      lastFrameB = frameB;
      lastAlpha = qAlpha;
    }

    function updateTargetFromPointer(clientX, clientY) {
      var stageRect = stageEl.getBoundingClientRect();
      var zoneRect = zoneEl.getBoundingClientRect();
      if (!stageRect.width || !zoneRect.height) return;

      if (clientY > zoneRect.bottom + 120) {
        if (isPointerActive) {
          resetToIdle();
        }
        return;
      }

      var centerX = stageRect.left + stageRect.width * 0.5;
      var centerY = stageRect.top + stageRect.height * 0.44;

      var spanX = Math.max(220, global.innerWidth * 0.42);
      var spanY = Math.max(180, stageRect.height * 0.6);

      var nx = clamp((clientX - centerX) / spanX, -1, 1);
      var ny = clamp((clientY - centerY) / spanY, -1, 1);

      isPointerActive = true;
      targetFrame = Math.abs(nx) < 0.03 ? IDLE_FRAME : clamp(IDLE_FRAME + nx * IDLE_FRAME, 0, TOTAL_FRAMES - 1);
      targetTiltX = ny * -2.6;
      scheduleTick();
    }

    function resetToIdle() {
      if (destroyed) return;
      isPointerActive = false;
      targetFrame = IDLE_FRAME;
      targetTiltX = 0;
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

      var followSpeed = isPointerActive ? 13.0 : 4.8;
      var factor = 1 - Math.exp(-followSpeed * dt);

      currentFrame += (targetFrame - currentFrame) * factor;
      curTiltX += (targetTiltX - curTiltX) * factor;

      drawInterpolatedFrame(currentFrame);
      canvasEl.style.transform =
        'perspective(1200px) rotateX(' + curTiltX.toFixed(2) + 'deg)';

      if (
        Math.abs(targetFrame - currentFrame) > 0.03 ||
        Math.abs(targetTiltX - curTiltX) > 0.05
      ) {
        rafId = global.requestAnimationFrame(tick);
      } else {
        currentFrame = targetFrame;
        curTiltX = targetTiltX;
        drawInterpolatedFrame(currentFrame);
        canvasEl.style.transform =
          'perspective(1200px) rotateX(' + curTiltX.toFixed(2) + 'deg)';
      }
    }

    function handlePointerMove(e) {
      if (destroyed || (reducedMotionQuery && reducedMotionQuery.matches)) return;
      updateTargetFromPointer(e.clientX, e.clientY);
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
