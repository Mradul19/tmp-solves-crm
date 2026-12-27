'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Layer 0 (drifting vivid mesh orbs) + Layer 1 (Three.js 3D glassy sculptures)
 * Matching the TMPSolves Light Glassmorphism & 3D Studio aesthetic.
 * Gracefully falls back to CSS 3D glass orbs if WebGL is unavailable.
 */
export function GlassBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let rafId = 0;
    let disposed = false;
    let cleanupFns: Array<() => void> = [];

    (async () => {
      try {
        const THREE = await import('three');
        if (disposed || !canvasRef.current) return;

        const renderer = new THREE.WebGLRenderer({
          canvas: canvasRef.current,
          alpha: true,
          antialias: true,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.25;

        const createStudioEnvMap = () => {
          const c = document.createElement('canvas');
          c.width = 1024;
          c.height = 512;
          const ctx = c.getContext('2d');
          if (ctx) {
            const grad = ctx.createLinearGradient(0, 0, 1024, 512);
            grad.addColorStop(0.0, '#1e3a8a');
            grad.addColorStop(0.22, '#3b82f6');
            grad.addColorStop(0.42, '#f43f5e');
            grad.addColorStop(0.62, '#8b5cf6');
            grad.addColorStop(0.82, '#f59e0b');
            grad.addColorStop(1.0, '#10b981');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 1024, 512);

            ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
            ctx.fillRect(90, 40, 260, 95);
            ctx.fillRect(620, 60, 280, 110);
            ctx.fillRect(340, 310, 310, 70);

            const sheen = ctx.createLinearGradient(0, 200, 0, 320);
            sheen.addColorStop(0, 'rgba(255,255,255,0)');
            sheen.addColorStop(0.5, 'rgba(255,255,255,0.65)');
            sheen.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = sheen;
            ctx.fillRect(0, 200, 1024, 120);
          }
          const tex = new THREE.CanvasTexture(c);
          tex.mapping = THREE.EquirectangularReflectionMapping;
          return tex;
        };

        const scene = new THREE.Scene();
        const lightEnvMap = createStudioEnvMap();
        scene.environment = lightEnvMap;

        const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
        camera.position.set(0, 0, 14);

        scene.add(new THREE.AmbientLight(0xffffff, 0.85));

        const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
        keyLight.position.set(6, 10, 10);
        scene.add(keyLight);

        const sapphireLight = new THREE.PointLight(0x2563eb, 4.5, 40);
        sapphireLight.position.set(-8, 6, 6);
        scene.add(sapphireLight);

        const roseLight = new THREE.PointLight(0xf43f5e, 4.2, 40);
        roseLight.position.set(9, -4, 6);
        scene.add(roseLight);

        const goldLight = new THREE.PointLight(0xf59e0b, 3.2, 35);
        goldLight.position.set(2, 7, 4);
        scene.add(goldLight);

        const makeCrystalMat = (
          lightColor: number,
          lightEmissive: number,
          roughness = 0.06,
          opacity = 0.82
        ) =>
          new THREE.MeshPhysicalMaterial({
            color: lightColor,
            emissive: lightEmissive,
            emissiveIntensity: 0.14,
            roughness,
            metalness: 0.12,
            envMap: lightEnvMap,
            envMapIntensity: 2.2,
            clearcoat: 1.0,
            clearcoatRoughness: 0.04,
            reflectivity: 1.0,
            transparent: true,
            opacity,
          });

        // 1. Large Glass Torus Knot (Top-Right)
        const knotMesh = new THREE.Mesh(
          new THREE.TorusKnotGeometry(1.75, 0.48, 140, 28),
          makeCrystalMat(0x6366f1, 0x3b82f6, 0.05, 0.84)
        );
        knotMesh.position.set(5.8, 3.1, -1.2);
        scene.add(knotMesh);

        // 2. Faceted Crystal Icosahedron (Bottom-Left)
        const icoGeo = new THREE.IcosahedronGeometry(2.0, 0);
        const icoMesh = new THREE.Mesh(icoGeo, makeCrystalMat(0x2563eb, 0x1d4ed8, 0.06, 0.82));
        icoMesh.position.set(-6.1, -2.9, -1.4);
        const icoEdges = new THREE.LineSegments(
          new THREE.EdgesGeometry(icoGeo),
          new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })
        );
        icoMesh.add(icoEdges);
        scene.add(icoMesh);

        // 3. Frosted Glass Torus Ring (Mid-Right)
        const ringMesh = new THREE.Mesh(
          new THREE.TorusGeometry(1.45, 0.42, 32, 90),
          makeCrystalMat(0xf43f5e, 0xe11d48, 0.12, 0.8)
        );
        ringMesh.position.set(6.4, -2.5, -2.2);
        scene.add(ringMesh);

        // 4. Sculpted Liquid-Glass Pill / Capsule (Top-Left)
        const pillGroup = new THREE.Group();
        const pillMat = makeCrystalMat(0x0ea5e9, 0x0284c7, 0.05, 0.82);
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.5, 36), pillMat);
        const cap1 = new THREE.Mesh(new THREE.SphereGeometry(0.65, 36, 36), pillMat);
        cap1.position.y = 0.75;
        const cap2 = new THREE.Mesh(new THREE.SphereGeometry(0.65, 36, 36), pillMat);
        cap2.position.y = -0.75;
        pillGroup.add(cyl, cap1, cap2);
        pillGroup.position.set(-5.6, 3.6, -2.0);
        pillGroup.rotation.z = Math.PI / 4;
        scene.add(pillGroup);

        // 5. Floating Amethyst Sphere
        const amethystSphere = new THREE.Mesh(
          new THREE.SphereGeometry(1.15, 48, 48),
          makeCrystalMat(0x8b5cf6, 0x7c3aed, 0.05, 0.8)
        );
        amethystSphere.position.set(-1.2, 2.2, -4.5);
        scene.add(amethystSphere);

        // 6. Floating Champagne Sphere
        const champagneSphere = new THREE.Mesh(
          new THREE.SphereGeometry(0.95, 48, 48),
          makeCrystalMat(0xf59e0b, 0xd97706, 0.07, 0.78)
        );
        champagneSphere.position.set(1.8, -3.1, -3.8);
        scene.add(champagneSphere);

        let targetX = 0;
        let targetY = 0;
        const onMouseMove = (e: MouseEvent) => {
          targetX = (e.clientX / window.innerWidth - 0.5) * 1.4;
          targetY = (e.clientY / window.innerHeight - 0.5) * 1.0;
        };
        const onResize = () => {
          camera.aspect = window.innerWidth / window.innerHeight;
          camera.updateProjectionMatrix();
          renderer.setSize(window.innerWidth, window.innerHeight);
        };

        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('resize', onResize);

        const clock = new THREE.Clock();
        const animate = () => {
          if (disposed) return;
          rafId = window.requestAnimationFrame(animate);
          const t = clock.getElapsedTime();

          knotMesh.rotation.x = t * 0.22;
          knotMesh.rotation.y = t * 0.3;
          knotMesh.position.y = 3.1 + Math.sin(t * 0.9) * 0.28;

          icoMesh.rotation.x = t * 0.18;
          icoMesh.rotation.y = -t * 0.24;
          icoMesh.position.y = -2.9 + Math.cos(t * 0.8) * 0.26;

          ringMesh.rotation.x = t * 0.28;
          ringMesh.rotation.z = t * 0.2;
          ringMesh.position.y = -2.5 + Math.sin(t * 1.1 + 1.2) * 0.25;

          pillGroup.rotation.y = t * 0.35;
          pillGroup.rotation.x = Math.sin(t * 0.6) * 0.3;
          pillGroup.position.y = 3.6 + Math.cos(t * 0.95) * 0.22;

          amethystSphere.position.y = 2.2 + Math.sin(t * 0.75 + 2) * 0.32;
          champagneSphere.position.y = -3.1 + Math.cos(t * 0.85 + 1) * 0.28;

          camera.position.x += (targetX - camera.position.x) * 0.04;
          camera.position.y += (-targetY - camera.position.y) * 0.04;
          camera.lookAt(0, 0, 0);

          renderer.render(scene, camera);
        };
        animate();

        cleanupFns = [
          () => window.removeEventListener('mousemove', onMouseMove),
          () => window.removeEventListener('resize', onResize),
          () => {
            window.cancelAnimationFrame(rafId);
            lightEnvMap.dispose();
            renderer.dispose();
          },
        ];
      } catch {
        if (!disposed) setWebglFailed(true);
      }
    })();

    return () => {
      disposed = true;
      cleanupFns.forEach((fn) => fn());
    };
  }, []);

  return (
    <>
      <div className="ambient-orbs-layer" aria-hidden="true">
        <div className="mesh-orb orb-sapphire" />
        <div className="mesh-orb orb-rose" />
        <div className="mesh-orb orb-violet" />
        <div className="mesh-orb orb-amber" />
        <div className="mesh-orb orb-mint" />
      </div>

      {!webglFailed ? (
        <canvas ref={canvasRef} className="bg-3d-canvas" aria-hidden="true" />
      ) : (
        <div className="fixed inset-0 z-[1] pointer-events-none overflow-hidden" aria-hidden="true">
          <div className="fallback-crystal w-[260px] h-[260px] top-[6%] right-[4%]" />
          <div
            className="fallback-crystal w-[210px] h-[210px] bottom-[8%] left-[12%]"
            style={{ animationDelay: '-4s' }}
          />
          <div
            className="fallback-crystal w-[150px] h-[150px] top-[48%] right-[16%]"
            style={{ animationDelay: '-8s' }}
          />
        </div>
      )}
    </>
  );
}
