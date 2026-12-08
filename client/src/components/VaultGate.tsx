/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * "The vault gate": a softly lit round vault door with a slowly turning dial and
 * small glowing tokens travelling towards it. Built directly on three.js rather
 * than through a React renderer so the lazy chunk stays small; it renders only
 * while on screen and falls back to a static drawing without WebGL, under
 * reduced motion, or on low-memory devices.
 */

import { useEffect, useRef, useState } from 'react';
import {
  AmbientLight,
  Clock,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  TorusGeometry,
  BoxGeometry,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
} from 'three';

const TOKENS = 16;

function buildScene(camera: PerspectiveCamera) {
  const scene = new Scene();
  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [];
  const geo = <T extends BufferGeometry>(g: T) => {
    geometries.push(g);
    return g;
  };
  const mat = (options: ConstructorParameters<typeof MeshStandardMaterial>[0]) => {
    const m = new MeshStandardMaterial(options);
    materials.push(m);
    return m;
  };

  scene.add(new AmbientLight(0xffffff, 0.55));
  const key = new DirectionalLight(0xfff3e6, 1.4);
  key.position.set(5, 6, 8);
  scene.add(key);
  const fill = new DirectionalLight(0xc9d8c3, 0.35);
  fill.position.set(-6, -2, 3);
  scene.add(fill);

  const body = new Mesh(geo(new CylinderGeometry(3.1, 3.25, 0.7, 64)), mat({ color: '#8a6a52', metalness: 0.35, roughness: 0.55 }));
  body.rotation.x = Math.PI / 2;
  scene.add(body);

  const face = new Mesh(geo(new CylinderGeometry(2.75, 2.75, 0.06, 64)), mat({ color: '#e9e2d6', metalness: 0.15, roughness: 0.7 }));
  face.rotation.x = Math.PI / 2;
  face.position.z = 0.36;
  scene.add(face);

  const ring = new Mesh(geo(new TorusGeometry(2.45, 0.05, 12, 96)), mat({ color: '#9c4a22', metalness: 0.6, roughness: 0.35 }));
  ring.position.z = 0.36;
  scene.add(ring);

  const inner = new Mesh(geo(new TorusGeometry(1.9, 0.03, 10, 96)), mat({ color: '#b7ad9d', metalness: 0.4, roughness: 0.5 }));
  inner.position.z = 0.4;
  scene.add(inner);

  const dial = new Group();
  dial.position.z = 0.46;
  const hub = new Mesh(geo(new CylinderGeometry(0.62, 0.66, 0.16, 48)), mat({ color: '#5e2c14', metalness: 0.5, roughness: 0.35 }));
  hub.rotation.x = Math.PI / 2;
  dial.add(hub);
  const spokeGeo = geo(new BoxGeometry(0.16, 0.16, 0.12));
  const spokeMat = mat({ color: '#9c4a22', metalness: 0.6, roughness: 0.3 });
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const spoke = new Mesh(spokeGeo, spokeMat);
    spoke.position.set(Math.cos(angle) * 1.25, Math.sin(angle) * 1.25, 0);
    spoke.rotation.z = angle;
    dial.add(spoke);
  }
  scene.add(dial);

  const centre = new Mesh(geo(new SphereGeometry(0.16, 24, 24)), mat({ color: '#e58a5c', emissive: '#9c4a22', emissiveIntensity: 0.6, metalness: 0.4 }));
  centre.position.z = 0.5;
  scene.add(centre);

  const tokens = new InstancedMesh(geo(new SphereGeometry(0.13, 12, 12)), mat({ color: '#9c4a22', emissive: '#9c4a22', emissiveIntensity: 0.25 }), TOKENS);
  const data = Array.from({ length: TOKENS }, (_, i) => ({
    z: -8 + ((i * 1.7) % 12),
    x: Math.sin(i * 2.1) * 2.2,
    y: Math.cos(i * 1.4) * 1.4,
    speed: 0.25 + (i % 4) * 0.08,
  }));
  scene.add(tokens);

  const shadow = new Mesh(geo(new PlaneGeometry(9, 7)), mat({ color: '#000000', transparent: true, opacity: 0.08, side: DoubleSide }));
  shadow.position.z = 2.2;
  scene.add(shadow);

  const floor = new Mesh(geo(new PlaneGeometry(8, 8)), mat({ color: '#f1eee9', side: DoubleSide }));
  floor.position.set(0, -2.55, 1.6);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const root = new Group();
  // Everything except the floor tilts gently with the pointer.
  [body, face, ring, inner, dial, centre, tokens].forEach((m) => root.add(m));
  scene.add(root);

  return {
    scene,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      void camera;
    },
  };
}

function Gate({ host, active }: { host: HTMLDivElement; active: boolean }) {
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    host.appendChild(renderer.domElement);

    const camera = new PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0.9, 9.2);
    camera.lookAt(0, -0.15, 0);
    const { scene, dispose } = buildScene(camera);
    const root = scene.children[scene.children.length - 1] as Group;
    const dial = root.children.find((c) => c instanceof Group) as Group | undefined;
    const tokens = root.children.find((c) => c instanceof InstancedMesh) as InstancedMesh | undefined;
    const tokenData = Array.from({ length: TOKENS }, (_, i) => ({
      z: -8 + ((i * 1.7) % 12),
      x: Math.sin(i * 2.1) * 2.2,
      y: Math.cos(i * 1.4) * 1.4,
      speed: 0.25 + (i % 4) * 0.08,
    }));

    const resize = () => {
      const { clientWidth, clientHeight } = host;
      if (!clientWidth || !clientHeight) return;
      renderer.setSize(clientWidth, clientHeight, false);
      camera.aspect = clientWidth / clientHeight;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    let pointerX = 0;
    let pointerY = 0;
    const onPointer = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      pointerX = MathUtils.clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      pointerY = MathUtils.clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    };
    window.addEventListener('pointermove', onPointer, { passive: true });

    const clock = new Clock();
    const matrix = new Matrix4();
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      if (!activeRef.current) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      if (dial) dial.rotation.z += delta * 0.25;
      root.rotation.y = MathUtils.lerp(root.rotation.y, pointerX * 0.08, 0.05);
      root.rotation.x = MathUtils.lerp(root.rotation.x, -pointerY * 0.05, 0.05);
      if (tokens) {
        tokenData.forEach((t, i) => {
          t.z += delta * t.speed;
          if (t.z > 3) t.z = -9;
          matrix.makeTranslation(t.x, t.y, t.z);
          tokens.setMatrixAt(i, matrix);
        });
        tokens.instanceMatrix.needsUpdate = true;
      }
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('pointermove', onPointer);
      dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [host]);

  return null;
}

export function VaultGate({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(true);
  const [webgl, setWebgl] = useState(true);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    try {
      const canvas = document.createElement('canvas');
      setWebgl(!!(canvas.getContext('webgl2') || canvas.getContext('webgl')));
    } catch {
      setWebgl(false);
    }
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver((entries) => setVisible(entries[0]?.isIntersecting ?? false), { threshold: 0.1 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={ref} className={className} aria-label="A softly lit vault door with a turning dial; agent requests travel towards it" role="img">
      {webgl && !reduced ? (
        <>
          <div ref={setHost} className="h-full w-full" aria-hidden />
          {host ? <Gate host={host} active={visible} /> : null}
        </>
      ) : (
        <VaultFallback />
      )}
    </div>
  );
}

export function VaultFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <svg viewBox="0 0 400 400" className="h-full max-h-[440px] w-full max-w-[440px]" aria-hidden>
        <defs>
          <radialGradient id="vault-glow" cx="50%" cy="40%" r="60%">
            <stop offset="0%" stopColor="#f6efe6" />
            <stop offset="100%" stopColor="#e9e2d6" />
          </radialGradient>
        </defs>
        <ellipse cx="200" cy="360" rx="150" ry="18" fill="#e2ddd5" />
        <circle cx="200" cy="200" r="150" fill="#8a6a52" />
        <circle cx="200" cy="200" r="132" fill="url(#vault-glow)" />
        <circle cx="200" cy="200" r="120" fill="none" stroke="#9c4a22" strokeWidth="3" />
        <circle cx="200" cy="200" r="92" fill="none" stroke="#b7ad9d" strokeWidth="2" />
        <circle cx="200" cy="200" r="30" fill="#5e2c14" />
        <circle cx="200" cy="200" r="10" fill="#e58a5c" />
        {Array.from({ length: 8 }).map((_, i) => {
          const a = (i * Math.PI) / 4;
          return <rect key={i} x={200 + Math.cos(a) * 62 - 5} y={200 + Math.sin(a) * 62 - 5} width="10" height="10" fill="#9c4a22" transform={`rotate(${(i * 45) + 45} ${200 + Math.cos(a) * 62} ${200 + Math.sin(a) * 62})`} />;
        })}
        <line x1="70" y1="330" x2="330" y2="330" stroke="#b42318" strokeWidth="2" opacity="0.7" />
      </svg>
    </div>
  );
}
