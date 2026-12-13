'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface BoneTarget {
  bone: THREE.Object3D;
  restQuat: THREE.Quaternion;
}

function applyWorldDelta(
  target: BoneTarget | null,
  euler: THREE.Euler,
  parentQuatScratch: THREE.Quaternion,
  deltaQuatScratch: THREE.Quaternion
) {
  if (!target || !target.bone.parent) return;
  target.bone.parent.updateMatrixWorld(true);
  target.bone.parent.getWorldQuaternion(parentQuatScratch);
  deltaQuatScratch.setFromEuler(euler);
  const localDelta = parentQuatScratch
    .clone()
    .invert()
    .multiply(deltaQuatScratch)
    .multiply(parentQuatScratch);
  target.bone.quaternion.copy(localDelta).multiply(target.restQuat);
}

export function HeroKoala3DStage() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webglReady, setWebglReady] = useState(false);

  useEffect(() => {
    const stageEl = stageRef.current;
    const canvasEl = canvasRef.current;
    if (!stageEl || !canvasEl) return;

    let destroyed = false;
    let rafId: number | null = null;
    let renderer: THREE.WebGLRenderer | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    let scene: THREE.Scene | null = null;

    const zoneEl =
      stageEl.closest<HTMLElement>('[data-koala-zone="true"]') ||
      stageEl.parentElement ||
      stageEl;
    const reducedMotionQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvasEl,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xffffff);

    pmrem = new THREE.PMREMGenerator(renderer);
    envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.36;

    const hemi = new THREE.HemisphereLight(0xffffff, 0x94a3b8, 0.36);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.42);
    keyLight.position.set(1.1, 3.1, 4.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.radius = 8;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 12;
    keyLight.shadow.camera.left = -2;
    keyLight.shadow.camera.right = 2;
    keyLight.shadow.camera.top = 2.5;
    keyLight.shadow.camera.bottom = -1;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.42);
    rimLight.position.set(-2.4, 1.8, -1.5);
    scene.add(rimLight);

    const floorGeo = new THREE.PlaneGeometry(8, 8);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.085 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.001;
    floor.receiveShadow = true;
    scene.add(floor);

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0.98, 4.1);
    camera.lookAt(0, 0.92, 0);

    const syncSize = () => {
      if (!renderer || !stageEl) return;
      const rect = stageEl.getBoundingClientRect();
      const size = Math.max(260, Math.round(rect.width || 540));
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(size, size, false);
      camera.aspect = 1;
      camera.updateProjectionMatrix();
    };
    syncSize();

    let modelRoot: THREE.Object3D | null = null;
    let neckTarget: BoneTarget | null = null;
    let chestTarget: BoneTarget | null = null;
    let earLTarget: BoneTarget | null = null;
    let earRTarget: BoneTarget | null = null;

    let headX = 0;
    let headY = 0;
    let earX = 0;
    let earY = 0;
    let targetX = 0;
    let targetY = 0;
    let isPointerActive = false;
    let idleHoldTimer: number | null = null;
    let lastTime = performance.now();

    const clearIdleHold = () => {
      if (idleHoldTimer !== null) {
        window.clearTimeout(idleHoldTimer);
        idleHoldTimer = null;
      }
    };

    const parentQuatScratch = new THREE.Quaternion();
    const deltaQuatScratch = new THREE.Quaternion();
    const eulerScratch = new THREE.Euler(0, 0, 0, 'YXZ');

    const renderFrame = () => {
      if (!renderer || !scene || destroyed) return;
      if (modelRoot) {
        const yaw = headX * 0.44;
        const pitch = headY * 0.27;
        const roll = -headX * 0.08;

        const earYaw = earX * 0.44;
        const earPitch = earY * 0.27;

        eulerScratch.set(pitch * 0.09, yaw * 0.09, 0, 'YXZ');
        applyWorldDelta(chestTarget, eulerScratch, parentQuatScratch, deltaQuatScratch);

        eulerScratch.set(pitch, yaw, roll, 'YXZ');
        applyWorldDelta(neckTarget, eulerScratch, parentQuatScratch, deltaQuatScratch);

        // Ears lag slightly behind head rotation for light secondary motion
        eulerScratch.set(earPitch * 0.16, earYaw * 0.08, -earYaw * 0.14, 'YXZ');
        applyWorldDelta(earLTarget, eulerScratch, parentQuatScratch, deltaQuatScratch);
        applyWorldDelta(earRTarget, eulerScratch, parentQuatScratch, deltaQuatScratch);

        modelRoot.updateMatrixWorld(true);
      }
      renderer.render(scene, camera);
    };

    const scheduleTick = () => {
      if (destroyed || rafId !== null) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const tick = (now: number) => {
      rafId = null;
      if (destroyed) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const headSpeed = isPointerActive ? 13.5 : 4.5;
      const earSpeed = isPointerActive ? 7.8 : 3.4;
      const headFactor = 1 - Math.exp(-headSpeed * dt);
      const earFactor = 1 - Math.exp(-earSpeed * dt);

      headX += (targetX - headX) * headFactor;
      headY += (targetY - headY) * headFactor;
      earX += (headX - earX) * earFactor;
      earY += (headY - earY) * earFactor;

      renderFrame();

      const remaining =
        Math.hypot(targetX - headX, targetY - headY) +
        Math.hypot(headX - earX, headY - earY);
      if (remaining > 0.0015) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        headX = targetX;
        headY = targetY;
        earX = targetX;
        earY = targetY;
        renderFrame();
      }
    };

    const resetToIdle = () => {
      if (destroyed) return;
      clearIdleHold();
      isPointerActive = false;
      targetX = 0;
      targetY = 0;
      scheduleTick();
    };

    const scheduleDelayedIdleReturn = (delayMs = 420) => {
      if (destroyed) return;
      clearIdleHold();
      idleHoldTimer = window.setTimeout(() => {
        idleHoldTimer = null;
        resetToIdle();
      }, delayMs);
    };

    const updateTargetFromCoords = (clientX: number, clientY: number) => {
      if (destroyed || (reducedMotionQuery && reducedMotionQuery.matches)) return;
      const stageRect = stageEl.getBoundingClientRect();
      const zoneRect = zoneEl.getBoundingClientRect();
      if (!stageRect.width || !zoneRect.height) return;

      if (clientY > zoneRect.bottom + 140) {
        if (isPointerActive) resetToIdle();
        return;
      }

      clearIdleHold();
      const centerX = stageRect.left + stageRect.width * 0.5;
      const centerY = stageRect.top + stageRect.height * 0.44;
      const isCompact = window.innerWidth < 768;
      const spanX = isCompact
        ? Math.max(125, stageRect.width * 0.42)
        : Math.min(460, Math.max(210, window.innerWidth * 0.34));
      const spanY = isCompact
        ? Math.max(115, stageRect.height * 0.42)
        : Math.min(320, Math.max(170, stageRect.height * 0.58));

      let nx = (clientX - centerX) / spanX;
      let ny = (clientY - centerY) / spanY;
      const mag = Math.hypot(nx, ny);
      if (mag > 1) {
        nx /= mag;
        ny /= mag;
      }

      isPointerActive = true;
      if (mag < 0.02) {
        targetX = 0;
        targetY = 0;
      } else {
        targetX = nx;
        targetY = ny;
      }
      scheduleTick();
    };

    const handlePointerMove = (e: PointerEvent) => {
      updateTargetFromCoords(e.clientX, e.clientY);
    };

    const handlePointerEnd = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        scheduleDelayedIdleReturn(420);
      }
    };

    const handleStageTouchStart = (e: TouchEvent) => {
      if (destroyed || (reducedMotionQuery && reducedMotionQuery.matches)) return;
      const t = e.touches && e.touches[0];
      if (!t) return;
      if (e.cancelable) e.preventDefault();
      updateTargetFromCoords(t.clientX, t.clientY);
    };

    const handleStageTouchMove = (e: TouchEvent) => {
      if (destroyed || (reducedMotionQuery && reducedMotionQuery.matches)) return;
      const t = e.touches && e.touches[0];
      if (!t) return;
      if (e.cancelable) e.preventDefault();
      updateTargetFromCoords(t.clientX, t.clientY);
    };

    const handleGlobalTouch = (e: TouchEvent) => {
      if (destroyed || (reducedMotionQuery && reducedMotionQuery.matches)) return;
      const t = e.touches && e.touches[0];
      if (!t) return;
      updateTargetFromCoords(t.clientX, t.clientY);
    };

    const handleTouchEnd = () => {
      scheduleDelayedIdleReturn(420);
    };

    const handleResize = () => {
      syncSize();
      renderFrame();
    };

    const loader = new GLTFLoader();
    loader.load(
      '/hero-koala.glb',
      (gltf) => {
        if (destroyed || !scene) return;
        const root = gltf.scene;
        root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });

        const box = new THREE.Box3().setFromObject(root);
        const center = new THREE.Vector3();
        box.getCenter(center);
        root.position.set(-center.x, -box.min.y, -center.z);
        scene.add(root);
        root.updateMatrixWorld(true);

        const makeTarget = (name: string): BoneTarget | null => {
          const bone = root.getObjectByName(name);
          return bone ? { bone, restQuat: bone.quaternion.clone() } : null;
        };

        neckTarget = makeTarget('Bone_004');
        chestTarget = makeTarget('Bone_001');
        earLTarget = makeTarget('Bone_023');
        earRTarget = makeTarget('Bone_025');
        modelRoot = root;

        syncSize();
        renderFrame();
        setWebglReady(true);
      },
      undefined,
      () => {
        // Keep high-res static poster visible if WebGL load fails
      }
    );

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerEnd, { passive: true });
    window.addEventListener('pointercancel', handlePointerEnd, { passive: true });
    stageEl.addEventListener('touchstart', handleStageTouchStart, { passive: false });
    stageEl.addEventListener('touchmove', handleStageTouchMove, { passive: false });
    window.addEventListener('touchstart', handleGlobalTouch, { passive: true });
    window.addEventListener('touchmove', handleGlobalTouch, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    document.addEventListener('mouseleave', resetToIdle, { passive: true });
    window.addEventListener('blur', resetToIdle, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      destroyed = true;
      clearIdleHold();
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
      stageEl.removeEventListener('touchstart', handleStageTouchStart);
      stageEl.removeEventListener('touchmove', handleStageTouchMove);
      window.removeEventListener('touchstart', handleGlobalTouch);
      window.removeEventListener('touchmove', handleGlobalTouch);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
      document.removeEventListener('mouseleave', resetToIdle);
      window.removeEventListener('blur', resetToIdle);
      window.removeEventListener('resize', handleResize);

      if (modelRoot) {
        modelRoot.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = mesh.material;
          if (Array.isArray(mat)) {
            mat.forEach((m) => m.dispose());
          } else if (mat) {
            mat.dispose();
          }
        });
      }
      floorGeo.dispose();
      floorMat.dispose();
      envRT?.dispose();
      pmrem?.dispose();
      renderer?.dispose();
    };
  }, []);

  return (
    <div
      ref={stageRef}
      style={{
        width: 'min(100%, calc(100vw - 32px), 540px)',
        maxWidth: '540px',
        aspectRatio: '1 / 1',
        margin: '0 auto',
        position: 'relative',
        backgroundColor: '#FFFFFF',
        userSelect: 'none',
        touchAction: 'none',
      }}
    >
      {/* Matching First-Paint Studio Poster (zero layout shift while GLB loads) */}
      <img
        src="/hero-koala-poster.png"
        alt="The Influencer's Agency Interactive 3D Mascot"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          display: 'block',
          transition: 'opacity 0.25s ease',
          opacity: webglReady ? 0 : 1,
          pointerEvents: 'none',
        }}
      />

      {/* Interactive Real-Time 3D Rigged WebGL Stage */}
      <canvas
        ref={canvasRef}
        aria-label="Interactive 3D TIA Mascot"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
          touchAction: 'none',
          transition: 'opacity 0.25s ease',
          opacity: webglReady ? 1 : 0,
        }}
      />
    </div>
  );
}
