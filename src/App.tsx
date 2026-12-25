import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

type Scene = 'intro' | 'gift' | 'pieces' | 'build' | 'reveal' | 'cake' | 'wish' | 'final';
const SCENES: Scene[] = ['intro', 'gift', 'pieces', 'build', 'reveal', 'cake', 'wish', 'final'];
interface Step { id: string; name: string; hint: string; icon: string; pos: [number, number, number]; rot: [number, number, number]; size: [number, number, number]; kind: 'brick' | 'eye' | 'tooth' | 'mouth' | 'head' | 'chest' | 'hand'; }
const STEPS: Step[] = [
  { id: 'leg-l', name: 'الرجل اليسرى', hint: 'اسحبي القطعة إلى مكانها المضيء', icon: '🦵', pos: [-0.5, -2.2, 0], rot: [0, 0, 0], size: [0.6, 1.2, 0.7], kind: 'brick' },
  { id: 'leg-r', name: 'الرجل اليمنى', hint: 'قطعة ثانية للتوازن', icon: '🦵', pos: [0.5, -2.2, 0], rot: [0, 0, 0], size: [0.6, 1.2, 0.7], kind: 'brick' },
  { id: 'hips', name: 'الحوض', hint: 'اربطي الرجلين بالجذع', icon: '🧱', pos: [0, -1.4, 0], rot: [0, 0, 0], size: [1.5, 0.5, 0.8], kind: 'brick' },
  { id: 'torso-1', name: 'أسفل الجذع', hint: 'لبنة سوداء كبيرة', icon: '🧱', pos: [0, -0.8, 0], rot: [0, 0, 0], size: [1.7, 0.6, 0.85], kind: 'brick' },
  { id: 'chest', name: 'الصدر والعنكبوت', hint: 'هنا يظهر شعار فينوم الأبيض', icon: '🕷️', pos: [0, -0.1, 0], rot: [0, 0, 0], size: [1.8, 0.8, 0.9], kind: 'chest' },
  { id: 'shoulder', name: 'الكتفان', hint: 'عرض البطل', icon: '🧱', pos: [0, 0.5, 0], rot: [0, 0, 0], size: [1.6, 0.5, 0.85], kind: 'brick' },
  { id: 'arm-l1', name: 'الذراع الأيسر', hint: 'ذراع قوية', icon: '💪', pos: [-1.15, 0.2, 0], rot: [0, 0, 0.25], size: [0.45, 1.1, 0.5], kind: 'brick' },
  { id: 'hand-l', name: 'اليد اليسرى', hint: 'يد على شكل حرف C', icon: '🤏', pos: [-1.35, -0.55, 0.1], rot: [0, 0, 0], size: [0.4, 0.4, 0.4], kind: 'hand' },
  { id: 'arm-r1', name: 'الذراع الأيمن', hint: 'الذراع الأخرى', icon: '💪', pos: [1.15, 0.2, 0], rot: [0, 0, -0.25], size: [0.45, 1.1, 0.5], kind: 'brick' },
  { id: 'hand-r', name: 'اليد اليمنى', hint: 'لتحمل الكيكة لاحقاً', icon: '🤏', pos: [1.35, -0.55, 0.1], rot: [0, 0, 0], size: [0.4, 0.4, 0.4], kind: 'hand' },
  { id: 'neck', name: 'الرقبة', hint: 'وصلة صغيرة', icon: '🧱', pos: [0, 0.95, 0], rot: [0, 0, 0], size: [0.6, 0.35, 0.6], kind: 'brick' },
  { id: 'head', name: 'الرأس والوجه', hint: 'عينان بيضاء وفم أحمر مرعب لطيف', icon: '🗿', pos: [0, 1.7, 0], rot: [0, 0, 0], size: [1.5, 1.1, 1.2], kind: 'head' },
  { id: 'stud', name: 'مسمار الرأس', hint: 'لمسة الليغو الأخيرة', icon: '⚫', pos: [0, 2.4, 0], rot: [0, 0, 0], size: [0.5, 0.25, 0.5], kind: 'brick' },
];
const TOTAL = STEPS.length;
const PHASES = [{ n: 1, ic: '🦵', lb: 'الأرجل' }, { n: 2, ic: '🧱', lb: 'الجذع' }, { n: 3, ic: '🕷️', lb: 'العنكبوت' }, { n: 4, ic: '💪', lb: 'الأذرع' }, { n: 5, ic: '🤏', lb: 'اليدان' }, { n: 6, ic: '🗿', lb: 'الرأس' }, { n: 7, ic: '⚫', lb: 'اللمسة الأخيرة' }];

/* ---- canvas textures (no external assets) ---- */
function tex(draw: (c: CanvasRenderingContext2D, s: number) => void, s = 512) {
  const cv = document.createElement('canvas'); cv.width = cv.height = s; const c = cv.getContext('2d')!; draw(c, s);
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
}
const FACE = tex((c, s) => {
  c.clearRect(0, 0, s, s);
  c.fillStyle = '#f5f5fa';
  const eye = (x: number, flip: number) => { c.save(); c.translate(x, s * .34); c.scale(flip, 1); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * .16, -s * .1, s * .2, s * .02); c.quadraticCurveTo(s * .14, s * .12, 0, s * .1); c.closePath(); c.fill(); c.restore(); };
  eye(s * .28, 1); eye(s * .72, -1);
  c.fillStyle = '#c0392b'; c.beginPath(); c.moveTo(s * .2, s * .6); c.quadraticCurveTo(s * .5, s * .82, s * .8, s * .6); c.quadraticCurveTo(s * .5, s * .72, s * .2, s * .6); c.fill();
  c.fillStyle = '#f5f5fa';
  for (let i = 0; i < 9; i++) { const x = s * .24 + i * s * .065; c.beginPath(); c.moveTo(x, s * .62); c.lineTo(x + s * .03, s * .62); c.lineTo(x + s * .015, s * .7); c.closePath(); c.fill(); c.beginPath(); c.moveTo(x, s * .74); c.lineTo(x + s * .03, s * .74); c.lineTo(x + s * .015, s * .66); c.closePath(); c.fill(); }
});
const SPIDER = tex((c, s) => {
  c.clearRect(0, 0, s, s); c.fillStyle = '#f2f2f7'; c.strokeStyle = '#f2f2f7'; c.lineWidth = s * .03; c.lineCap = 'round';
  c.beginPath(); c.ellipse(s * .5, s * .42, s * .07, s * .12, 0, 0, 7); c.fill();
  c.beginPath(); c.ellipse(s * .5, s * .62, s * .09, s * .16, 0, 0, 7); c.fill();
  for (const sy of [-1, 1]) for (let i = 0; i < 4; i++) { const y = s * (.4 + i * .09); c.beginPath(); c.moveTo(s * .5, y); c.quadraticCurveTo(s * (.5 + sy * .22), y - s * .06, s * (.5 + sy * .34), y + s * .1); c.stroke(); }
});
const ENGRAVE = tex((c, s) => {
  c.clearRect(0, 0, s, s); c.fillStyle = '#d9d9e2'; c.textAlign = 'center';
  c.font = `900 ${s * .2}px Cairo, sans-serif`; c.fillText('VENOM', s / 2, s * .34);
  c.font = `600 ${s * .09}px Cairo, sans-serif`; c.fillText('— RAGHAD —', s / 2, s * .52);
  c.font = `400 ${s * .05}px Cairo, sans-serif`; c.fillText('SPECIAL EDITION', s / 2, s * .64);
}, 1024);
const FANG = tex((c, s) => { c.clearRect(0, 0, s, s); c.fillStyle = '#d9d9e2'; c.beginPath(); c.moveTo(s * .5, s * .2); c.quadraticCurveTo(s * .2, s * .5, s * .35, s * .85); c.quadraticCurveTo(s * .45, s * .6, s * .5, s * .55); c.quadraticCurveTo(s * .55, s * .6, s * .65, s * .85); c.quadraticCurveTo(s * .8, s * .5, s * .5, s * .2); c.fill(); });
const VELVET = tex((c, s) => { c.fillStyle = '#0a0a10'; c.fillRect(0, 0, s, s); for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(30,30,45,${Math.random() * .5})`; c.fillRect(Math.random() * s, Math.random() * s, 2, 2); } }, 256);

const MAT = {
  black: new THREE.MeshStandardMaterial({ color: '#101018', roughness: .3, metalness: .5, emissive: '#070a12', emissiveIntensity: .7 }),
  dark: new THREE.MeshStandardMaterial({ color: '#1a1a24', roughness: .45, metalness: .4, emissive: '#0a0d15', emissiveIntensity: .7 }),
  silver: new THREE.MeshStandardMaterial({ color: '#d9d9e2', roughness: .15, metalness: .95 }),
  white: new THREE.MeshStandardMaterial({ color: '#f5f5fa', roughness: .25, emissive: '#ffffff', emissiveIntensity: .5 }),
  flame: new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff7a1a', emissiveIntensity: 3 }),
  cake: new THREE.MeshStandardMaterial({ color: '#15151d', roughness: .5, metalness: .25, emissive: '#0a0d15', emissiveIntensity: .7 }),
};
const STUD = new THREE.CylinderGeometry(.085, .085, .1, 14);

let actx: AudioContext | null = null; let soundOn = true;
function tone(f: number, d = .16, t: OscillatorType = 'sine', v = .12, dl = 0) { if (!soundOn) return; try { actx = actx || new (window.AudioContext || (window as any).webkitAudioContext)(); const s = actx.currentTime + dl, o = actx.createOscillator(), g = actx.createGain(); o.type = t; o.frequency.value = f; g.gain.setValueAtTime(.0001, s); g.gain.exponentialRampToValueAtTime(v, s + .02); g.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(g); g.connect(actx.destination); o.start(s); o.stop(s + d + .05); } catch {} }
const sfx = { start: () => { tone(523, .2); tone(784, .25, 'sine', .1, .12); }, open: () => { tone(392, .3, 'triangle'); tone(587, .35, 'triangle', .1, .15); tone(880, .4, 'sine', .08, .3); }, snap: () => { tone(660, .1, 'square', .06); tone(990, .14, 'sine', .1, .06); }, undo: () => tone(330, .12, 'triangle', .08), light: () => { tone(700, .12); tone(1050, .16, 'sine', .1, .08); }, wish: () => [880, 1108, 1318, 1760].forEach((f, i) => tone(f, .22, 'sine', .08, i * .09)), poke: () => { tone(220, .12, 'sawtooth', .06); tone(440, .1, 'square', .05, .06); }, birthday: () => [392, 392, 440, 392, 523, 494, 392, 392, 440, 392, 587, 523].forEach((f, i) => tone(f, .28, 'triangle', .11, i * .26)) };
const MELODY = [330, 392, 440, 392, 330, 294, 330, 392, 440, 494, 440, 392];
function useMusic() { const [playing, setPlaying] = useState(false); const timer = useRef<any>(null); const i = useRef(0); const gain = useRef<GainNode | null>(null);
  const stop = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; if (gain.current) gain.current.gain.value = 0; setPlaying(false); };
  const play = () => { try { actx = actx || new (window.AudioContext || (window as any).webkitAudioContext)(); if (!gain.current) { gain.current = actx.createGain(); gain.current.connect(actx.destination); } gain.current.gain.value = soundOn ? .09 : 0;
    const step = () => { if (!actx || !gain.current) return; const f = MELODY[i.current % MELODY.length]; i.current++; const s = actx.currentTime; const o = actx.createOscillator(), g = actx.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, s); g.gain.exponentialRampToValueAtTime(1, s + .03); g.gain.exponentialRampToValueAtTime(.0001, s + .4); o.connect(g); g.connect(gain.current); o.start(s); o.stop(s + .45); const b = actx.createOscillator(), bg = actx.createGain(); b.type = 'sine'; b.frequency.value = f / 2; bg.gain.setValueAtTime(.0001, s); bg.gain.exponentialRampToValueAtTime(.6, s + .03); bg.gain.exponentialRampToValueAtTime(.0001, s + .4); b.connect(bg); bg.connect(gain.current); b.start(s); b.stop(s + .45); timer.current = setTimeout(step, 420); };
    step(); setPlaying(true); } catch {} };
  useEffect(() => { if (gain.current) gain.current.gain.value = playing && soundOn ? .09 : 0; }, [playing, soundOn]);
  useEffect(() => () => stop(), []);
  return { playing, toggle: () => (playing ? stop() : play()) };
}

function Brick({ size, material, studs = true }: { size: [number, number, number]; material: THREE.Material; studs?: boolean }) {
  const [w, h, d] = size; const nx = Math.max(1, Math.round(w / .5)); const nz = Math.max(1, Math.round(d / .5)); const cells = studs && w > .35 && d > .35 ? nx * nz : 0;
  return <group><mesh material={material} castShadow receiveShadow><boxGeometry args={[w, h, d]} /></mesh>{Array.from({ length: cells }).map((_, i) => { const ix = i % nx, iz = Math.floor(i / nx); return <mesh key={i} geometry={STUD} material={material} castShadow position={[-w / 2 + (ix + .5) * (w / nx), h / 2 + .05, -d / 2 + (iz + .5) * (d / nz)]} />; })}</group>;
}
function PopIn({ children }: { children: ReactNode }) { const r = useRef<THREE.Group>(null); const t = useRef(0); useFrame((_, dt) => { t.current = Math.min(1, t.current + dt * 3.2); r.current?.scale.setScalar(1.35 - .35 * (1 - Math.pow(1 - t.current, 3))); }); return <group ref={r}>{children}</group>; }
function StepMesh({ step }: { step: Step }) {
  if (step.kind === 'hand') return <mesh material={MAT.black} castShadow rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[.18, .07, 10, 20, Math.PI * 1.4]} /></mesh>;
  if (step.kind === 'head') return <group><Brick size={step.size} material={MAT.black} studs={false} /><mesh position={[0, 0, step.size[2] / 2 + .01]}><planeGeometry args={[step.size[0] * .95, step.size[1] * .95]} /><meshStandardMaterial map={FACE} transparent emissive="#ffffff" emissiveIntensity={.25} emissiveMap={FACE} /></mesh></group>;
  if (step.kind === 'chest') return <group><Brick size={step.size} material={MAT.dark} studs={false} /><mesh position={[0, 0, step.size[2] / 2 + .01]}><planeGeometry args={[step.size[0] * .8, step.size[1] * .95]} /><meshStandardMaterial map={SPIDER} transparent emissive="#ffffff" emissiveIntensity={.3} emissiveMap={SPIDER} /></mesh></group>;
  return <Brick size={step.size} material={step.id === 'shoulder' || step.id === 'stud' ? MAT.dark : MAT.black} />;
}
function Venom({ placed, complete, pose, poke, onPoke, scale, spin, ghost }: { placed: string[]; complete: boolean; pose: 'idle' | 'hold'; poke: number; onPoke: () => void; scale: number; spin: number; ghost: boolean }) {
  const root = useRef<THREE.Group>(null); const jump = useRef(-10);
  useEffect(() => { if (poke > 0) jump.current = 0; }, [poke]);
  useFrame((s, dt) => { if (!root.current) return; const t = s.clock.elapsedTime; jump.current += dt; const j = jump.current < .7 ? Math.sin((jump.current / .7) * Math.PI) * .5 : 0; root.current.position.y = Math.sin(t * 1.4) * .05 + j; root.current.rotation.y += dt * spin * .3; });
  useEffect(() => { [MAT.black, MAT.dark].forEach((m) => { m.wireframe = ghost; }); }, [ghost]);
  const hold = pose === 'hold';
  return <group ref={root} scale={scale} onClick={(e) => { e.stopPropagation(); onPoke(); }} onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = 'auto')}>
    {STEPS.map((s) => { if (!complete && !placed.includes(s.id)) return null; const arm = s.id.startsWith('arm') || s.id.startsWith('hand');
      const rot: [number, number, number] = hold && arm ? [-1.15, s.rot[1], s.rot[2] * .3] : s.rot; const pos: [number, number, number] = hold && arm ? [s.pos[0] * .8, s.pos[1] + .15, s.pos[2] + .55] : s.pos;
      return <group key={s.id} position={pos} rotation={rot}>{complete ? <StepMesh step={s} /> : <PopIn><StepMesh step={s} /></PopIn>}</group>; })}
    {complete && <pointLight position={[0, 2, 2.5]} intensity={1.4} color="#c9c9d4" distance={9} decay={2} />}
  </group>;
}
function GiftBox({ open, position = [0, 0, 0] as [number, number, number], scale = 1 }) {
  const lid = useRef<THREE.Group>(null); const glow = useRef<THREE.PointLight>(null);
  useFrame((_, dt) => { const k = 1 - Math.pow(.002, dt); if (lid.current) lid.current.rotation.x = THREE.MathUtils.lerp(lid.current.rotation.x, open ? -1.9 : 0, k); if (glow.current) glow.current.intensity = THREE.MathUtils.lerp(glow.current.intensity, open ? 3 : 0, k); });
  const W = 3, H = 1.2, D = 2, LH = .5;
  return <group position={position} scale={scale}>
    <mesh material={MAT.black} castShadow receiveShadow position={[0, H / 2, 0]}><boxGeometry args={[W, H, D]} /></mesh>
    <mesh position={[0, H - .1, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[W - .2, D - .2]} /><meshStandardMaterial map={VELVET} color="#1a1a24" roughness={1} /></mesh>
    <mesh position={[0, H / 2, D / 2 + .01]}><planeGeometry args={[1.2, .8]} /><meshStandardMaterial map={FANG} transparent emissive="#d9d9e2" emissiveIntensity={.3} emissiveMap={FANG} /></mesh>
    {[[-W / 2 + .1, D / 2 - .1], [W / 2 - .1, D / 2 - .1]].map((p, i) => <mesh key={i} material={MAT.silver} position={[p[0], H, p[1]]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[.05, .05, .3, 12]} /></mesh>)}
    <pointLight ref={glow} position={[0, H + .2, 0]} intensity={0} color="#fff2d9" distance={6} decay={2} />
    {open && <mesh position={[0, H - .05, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[W - .3, D - .3]} /><meshStandardMaterial color="#fff2d9" emissive="#ffe9c4" emissiveIntensity={1.6} /></mesh>}
    <group ref={lid} position={[0, H, -D / 2]}>
      <mesh material={MAT.black} castShadow position={[0, LH / 2, D / 2]}><boxGeometry args={[W + .1, LH, D + .1]} /></mesh>
      <mesh position={[0, LH + .01, D / 2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[W * .8, D * .8]} /><meshStandardMaterial map={ENGRAVE} transparent emissive="#d9d9e2" emissiveIntensity={.35} emissiveMap={ENGRAVE} /></mesh>
      <mesh position={[0, LH / 2, D + .06]}><planeGeometry args={[W * .7, LH * .8]} /><meshStandardMaterial map={ENGRAVE} transparent emissive="#d9d9e2" emissiveIntensity={.3} emissiveMap={ENGRAVE} /></mesh>
    </group>
  </group>;
}
function Cake({ lit, blown, position = [0, 0, 0] as [number, number, number], scale = 1 }) {
  const fl = useRef<THREE.Group>(null); useFrame((s) => { if (fl.current) { const t = s.clock.elapsedTime; fl.current.children.forEach((c, i) => c.scale.setScalar(1 + Math.sin(t * 9 + i * 1.7) * .18)); } });
  const cd: [number, number, number][] = [[-.28, 1.06, 0], [0, 1.06, .24], [.28, 1.06, 0], [0, 1.06, -.24], [-.14, 1.06, .14]];
  return <group position={position} scale={scale}>
    <mesh material={MAT.cake} castShadow receiveShadow><cylinderGeometry args={[.85, .95, .42, 32]} /></mesh>
    <mesh material={MAT.cake} castShadow position={[0, .42, 0]}><cylinderGeometry args={[.68, .78, .36, 32]} /></mesh>
    <mesh material={MAT.cake} castShadow position={[0, .78, 0]}><cylinderGeometry args={[.5, .6, .32, 32]} /></mesh>
    <mesh material={MAT.silver} position={[0, .22, 0]}><torusGeometry args={[.83, .03, 8, 40]} /></mesh><mesh material={MAT.silver} position={[0, .6, 0]}><torusGeometry args={[.66, .03, 8, 40]} /></mesh><mesh material={MAT.silver} position={[0, .94, 0]}><torusGeometry args={[.48, .025, 8, 40]} /></mesh>
    {cd.map((p, i) => <group key={i} position={p}><mesh castShadow><cylinderGeometry args={[.035, .035, .28, 10]} /><meshStandardMaterial color="#f2f2f7" roughness={.5} /></mesh></group>)}
    {lit && !blown && <group ref={fl}>{cd.map((p, i) => <group key={i} position={[p[0], p[1] + .26, p[2]]}><mesh material={MAT.flame}><coneGeometry args={[.05, .15, 8]} /></mesh><pointLight intensity={.55} color="#ffab4d" distance={1.6} decay={2} /></group>)}</group>}
  </group>;
}
function Particles({ mode, count }: { mode: 'ambient' | 'confetti' | 'stars'; count: number }) {
  const ref = useRef<THREE.Points>(null);
  const { geo, mat, vel } = useMemo(() => { const g = new THREE.BufferGeometry(); const pos = new Float32Array(count * 3); const col = new Float32Array(count * 3); const v = new Float32Array(count * 3);
    const pal = mode === 'confetti' ? ['#f2f2f7', '#c9c9d4', '#8fb7ff', '#ffd9a0', '#ff5470', '#7dffb2'].map((c) => new THREE.Color(c)) : [new THREE.Color('#c9c9d4'), new THREE.Color('#8fb7ff'), new THREE.Color('#ffffff')];
    for (let i = 0; i < count; i++) { pos[i * 3] = (Math.random() - .5) * 12; pos[i * 3 + 1] = mode === 'confetti' ? Math.random() * 7 + 3 : (Math.random() - .5) * 9; pos[i * 3 + 2] = (Math.random() - .5) * 12; v[i * 3] = (Math.random() - .5) * .4; v[i * 3 + 1] = mode === 'confetti' ? -(.6 + Math.random() * 1.2) : mode === 'stars' ? .9 + Math.random() * 1.2 : .12 + Math.random() * .25; v[i * 3 + 2] = (Math.random() - .5) * .4; const c = pal[Math.floor(Math.random() * pal.length)]; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({ size: mode === 'confetti' ? .09 : .05, vertexColors: true, transparent: true, opacity: mode === 'ambient' ? .65 : .95, depthWrite: false, blending: mode === 'ambient' ? THREE.AdditiveBlending : THREE.NormalBlending }); return { geo: g, mat: m, vel: v }; }, [mode, count]);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  useFrame((s, dt) => { const p = geo.attributes.position.array as Float32Array; const t = s.clock.elapsedTime; for (let i = 0; i < count; i++) { p[i * 3] += (vel[i * 3] + Math.sin(t + i) * .15) * dt; p[i * 3 + 1] += vel[i * 3 + 1] * dt; p[i * 3 + 2] += vel[i * 3 + 2] * dt; if (mode === 'confetti' && p[i * 3 + 1] < -3) p[i * 3 + 1] = 7; if (mode !== 'confetti' && p[i * 3 + 1] > 5) p[i * 3 + 1] = -4.5; if (mode === 'stars' && p[i * 3 + 1] > 5) p[i * 3 + 1] = -2; } geo.attributes.position.needsUpdate = true; if (ref.current) ref.current.rotation.y = t * .02; });
  return <points ref={ref} geometry={geo} material={mat} />;
}
function Burst({ at }: { at: [number, number, number] }) { const ref = useRef<THREE.Points>(null); const life = useRef(0);
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); const n = 40; const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI; p[i * 3] = Math.sin(b) * Math.cos(a); p[i * 3 + 1] = Math.cos(b); p[i * 3 + 2] = Math.sin(b) * Math.sin(a); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return g; }, []);
  const mat = useMemo(() => new THREE.PointsMaterial({ color: '#f2f2f7', size: .07, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  useFrame((_, dt) => { life.current += dt; ref.current?.scale.setScalar(.2 + life.current * 2.4); mat.opacity = Math.max(0, 1 - life.current / .7); });
  return <points ref={ref} geometry={geo} material={mat} position={at} />;
}
function Ghost({ step, hot }: { step: Step; hot: boolean }) { const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8fb7ff', transparent: true, opacity: .3, depthWrite: false, emissive: '#8fb7ff', emissiveIntensity: .4 }), []); useEffect(() => () => mat.dispose(), [mat]); useFrame((s) => { mat.opacity = (hot ? .5 : .22) + Math.sin(s.clock.elapsedTime * 3.5) * .12; mat.emissiveIntensity = hot ? 1.2 : .4; }); return <mesh position={step.pos} rotation={step.rot} material={mat}><boxGeometry args={step.size} /></mesh>; }
function DraggablePiece({ step, onDrop, controls, onHot }: { step: Step; onDrop: (ok: boolean) => void; controls: React.MutableRefObject<any>; onHot: (h: boolean) => void }) {
  const g = useRef<THREE.Group>(null); const drag = useRef(false); const home: [number, number, number] = [-2.7, .3, .4];
  useFrame((s) => { if (g.current && !drag.current) { const t = s.clock.elapsedTime; g.current.position.y = home[1] + Math.sin(t * 2) * .1; g.current.rotation.y = t * .6; } });
  const pt = (e: ThreeEvent<PointerEvent>) => { const o = e.ray.origin, d = e.ray.direction; const t = -o.z / d.z; return new THREE.Vector3(o.x + d.x * t, o.y + d.y * t, .4); };
  return <group ref={g} position={home}
    onPointerDown={(e) => { e.stopPropagation(); drag.current = true; (e.target as any).setPointerCapture(e.pointerId); if (controls.current) controls.current.enabled = false; document.body.style.cursor = 'grabbing'; }}
    onPointerMove={(e) => { if (!drag.current || !g.current) return; const p = pt(e); g.current.position.set(p.x, p.y, .4); onHot(Math.hypot(p.x - step.pos[0], p.y - step.pos[1]) < 1); }}
    onPointerUp={(e) => { if (!drag.current) return; drag.current = false; (e.target as any).releasePointerCapture(e.pointerId); if (controls.current) controls.current.enabled = true; document.body.style.cursor = 'auto'; const p = g.current!.position; const ok = Math.hypot(p.x - step.pos[0], p.y - step.pos[1]) < 1; onHot(false); if (!ok && g.current) g.current.position.set(...home); onDrop(ok); }}>
    <group scale={1.15}><StepMesh step={step} /></group><pointLight intensity={1.6} color="#8fb7ff" distance={2.5} decay={2} />
  </group>;
}
function PiecesRing() { const g = useRef<THREE.Group>(null); useFrame((_, dt) => { if (g.current) g.current.rotation.y += dt * .25; }); return <group ref={g}>{STEPS.map((s, i) => { const a = (i / TOTAL) * Math.PI * 2; return <group key={s.id} position={[Math.cos(a) * 3.1, Math.sin(i * 1.3) * .5, Math.sin(a) * 3.1]} rotation={[0, -a, 0]}><group scale={.8}><StepMesh step={s} /></group></group>; })}</group>; }
const CAM: Record<Scene, { pos: [number, number, number]; tgt: [number, number, number] }> = { intro: { pos: [0, 1.2, 7.5], tgt: [0, .4, 0] }, gift: { pos: [0, 2.4, 6.5], tgt: [0, .7, 0] }, pieces: { pos: [0, 3.4, 7], tgt: [0, 0, 0] }, build: { pos: [0, .6, 7.2], tgt: [0, -.2, 0] }, reveal: { pos: [3.6, 1.4, 5.6], tgt: [0, 0, 0] }, cake: { pos: [0, .9, 6.2], tgt: [0, .1, .7] }, wish: { pos: [0, .7, 4.8], tgt: [0, .2, .9] }, final: { pos: [0, 1.7, 8.6], tgt: [0, .3, 0] } };
function Rig({ scene, controls, camDist }: { scene: Scene; controls: React.MutableRefObject<any>; camDist: number }) {
  const { camera } = useThree(); const active = useRef(true);
  const dest = useMemo(() => new THREE.Vector3(...CAM[scene].pos).multiplyScalar(camDist / 7), [scene, camDist]); const tgt = useMemo(() => new THREE.Vector3(...CAM[scene].tgt), [scene]);
  useEffect(() => { active.current = true; }, [scene, camDist]);
  useEffect(() => { const c = controls.current; if (!c) return; const stop = () => { active.current = false; }; c.addEventListener('start', stop); return () => c.removeEventListener('start', stop); }, [controls, scene]);
  useFrame((_, dt) => { const c = controls.current; if (!c || !active.current) return; const k = 1 - Math.pow(.004, Math.min(dt, .05)); camera.position.lerp(dest, k); c.target.lerp(tgt, k); c.update(); if (camera.position.distanceTo(dest) < .04) active.current = false; });
  return null;
}
function Lights({ intensity, angle, glow }: { intensity: number; angle: number; glow: number }) {
  useEffect(() => { [MAT.black, MAT.dark, MAT.white].forEach((m) => { m.emissiveIntensity = (m === MAT.white ? .5 : .7) * glow; }); }, [glow]);
  const x = Math.cos(angle) * 6, z = Math.sin(angle) * 6;
  return <>
    <ambientLight intensity={.5 * glow} /><hemisphereLight args={['#4a4a6a', '#0a0a12', .7 * glow]} />
    <directionalLight position={[x, 9, z]} intensity={2.2 * intensity} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8} />
    <directionalLight position={[-4, 3, 6]} intensity={.9 * intensity} color="#bcd0ff" />
    <pointLight position={[-6, 4, -6]} intensity={1.5 * glow} color="#8fb7ff" /><pointLight position={[4, 2, -4]} intensity={.8 * glow} color="#ffd9a0" /><pointLight position={[0, 1, 6]} intensity={1 * intensity} color="#ffffff" />
  </>;
}
function World(p: { scene: Scene; placed: string[]; boxOpen: boolean; lit: boolean; blown: boolean; wishSent: boolean; poke: number; burst: { n: number; at: [number, number, number] }; onDrop: (ok: boolean) => void; onPoke: () => void; controls: React.MutableRefObject<any>; hot: boolean; onHot: (h: boolean) => void; st: Studio }) {
  const { scene, placed, boxOpen, lit, blown, wishSent, poke, burst, onDrop, onPoke, controls, hot, onHot, st } = p;
  const next = STEPS[placed.length]; const spin = useRef<THREE.Group>(null);
  useFrame((_, dt) => { if (spin.current && (scene === 'reveal' || scene === 'final')) spin.current.rotation.y += dt * st.spin * .15; });
  return <>
    <color attach="background" args={['#07070c']} /><fog attach="fog" args={['#07070c', 13, 32]} />
    <Lights intensity={st.light} angle={st.angle} glow={st.glow} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.85, 0]} receiveShadow><circleGeometry args={[16, 48]} /><meshStandardMaterial color="#12121c" roughness={.3} metalness={.6} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.84, 0]}><ringGeometry args={[2.5, 2.65, 64]} /><meshBasicMaterial color="#8fb7ff" transparent opacity={.4} /></mesh>
    {st.grid && <gridHelper args={[20, 20, '#3a3a55', '#1a1a2a']} position={[0, -2.83, 0]} />}
    <Rig scene={scene} controls={controls} camDist={st.cam} />
    <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={.08} enablePan={false} minDistance={3} maxDistance={16} maxPolarAngle={1.5} />
    {(scene === 'intro' || scene === 'gift' || scene === 'pieces' || scene === 'build') && <Particles mode="ambient" count={st.particles} />}
    {(scene === 'reveal' || scene === 'final') && <Particles mode="confetti" count={st.particles + 150} />}
    {scene === 'wish' && wishSent && <Particles mode="stars" count={st.particles} />}
    {scene === 'wish' && !wishSent && <Particles mode="ambient" count={Math.round(st.particles * .7)} />}
    {scene === 'intro' && <PiecesRing />}
    {scene === 'gift' && <GiftBox open={boxOpen} position={[0, -2.85, 0]} scale={st.scale} />}
    {scene === 'pieces' && <PiecesRing />}
    {(scene === 'build' || scene === 'reveal') && <group ref={spin}><Venom placed={placed} complete={scene === 'reveal'} pose="idle" poke={poke} onPoke={onPoke} scale={st.scale} spin={st.spin} ghost={st.ghost} /></group>}
    {scene === 'build' && next && <Ghost step={next} hot={hot} />}
    {scene === 'build' && next && <DraggablePiece step={next} onDrop={onDrop} controls={controls} onHot={onHot} />}
    {burst.n > 0 && <Burst key={burst.n} at={burst.at} />}
    {(scene === 'cake' || scene === 'wish' || scene === 'final') && <group ref={spin}><Venom placed={STEPS.map((s) => s.id)} complete pose="hold" poke={poke} onPoke={onPoke} scale={st.scale} spin={st.spin} ghost={st.ghost} /><Cake lit={lit || scene === 'final'} blown={blown && scene !== 'final'} position={[0, -.95, 1.25]} scale={.85} /></group>}
    {scene === 'final' && <GiftBox open position={[-3.4, -2.85, -.5]} />}
  </>;
}
class Boundary extends Component<{ children: ReactNode }, { err: boolean }> { state = { err: false }; static getDerivedStateFromError() { return { err: true }; } render() { if (this.state.err) return <div className="fallback"><h1 className="shimmer" style={{ fontSize: 34 }}>حدث خطأ غير متوقع</h1><button className="btn" onClick={() => window.location.reload()}>إعادة المحاولة</button></div>; return this.props.children; } }
const Cat = ({ black }: { black: boolean }) => <svg width="52" height="52" viewBox="0 0 64 64"><g fill={black ? '#0d0d15' : '#f2f2f7'} stroke={black ? '#c9c9d4' : '#8a8a9c'} strokeWidth="1.5"><path d="M16 20 L12 6 L24 14 Z" /><path d="M48 20 L52 6 L40 14 Z" /><ellipse cx="32" cy="34" rx="18" ry="16" /><ellipse cx="32" cy="52" rx="14" ry="10" /></g><circle cx="26" cy="32" r="2.4" fill={black ? '#7dffb2' : '#333'} /><circle cx="38" cy="32" r="2.4" fill={black ? '#7dffb2' : '#333'} /></svg>;
interface Studio { scale: number; particles: number; spin: number; glow: number; light: number; angle: number; cam: number; grid: boolean; ghost: boolean; quality: number; }
const DEF: Studio = { scale: 1, particles: 200, spin: 1, glow: 1, light: 1, angle: .8, cam: 7, grid: false, ghost: false, quality: 1.5 };

export default function App() {
  const [loading, setLoading] = useState(true); const [scene, setScene] = useState<Scene>('intro'); const [boxOpen, setBoxOpen] = useState(false);
  const [history, setHistory] = useState<string[][]>([[]]); const [hIndex, setHIndex] = useState(0);
  const [lit, setLit] = useState(false); const [blown, setBlown] = useState(false); const [wish, setWish] = useState(''); const [wishSent, setWishSent] = useState(false);
  const [muted, setMuted] = useState(false); const [toast, setToast] = useState(0); const [poke, setPoke] = useState(0);
  const [burst, setBurst] = useState<{ n: number; at: [number, number, number] }>({ n: 0, at: [0, 0, 0] }); const [hot, setHot] = useState(false);
  const [modal, setModal] = useState<'' | 'letter' | 'music' | 'share'>(''); const [letterOpen, setLetterOpen] = useState(false); const [shot, setShot] = useState('');
  const [st, setSt] = useState<Studio>(DEF);
  const controls = useRef<any>(null); const music = useMusic();
  const placed = history[hIndex]; const progress = Math.round((placed.length / TOTAL) * 100);
  const webgl = useMemo(() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }, []);
  useEffect(() => { const t = setTimeout(() => setLoading(false), 1400); return () => clearTimeout(t); }, []);
  useEffect(() => { soundOn = !muted; }, [muted]);
  useEffect(() => { if (scene === 'build' && placed.length === TOTAL) { const t = setTimeout(() => { setScene('reveal'); sfx.birthday(); }, 1500); return () => clearTimeout(t); } }, [scene, placed.length]);
  useEffect(() => { if (scene === 'final') sfx.birthday(); }, [scene]);
  const go = (s: Scene) => setScene(s);
  const snap = () => { const n = STEPS[placed.length]; if (!n) return; const nh = [...history.slice(0, hIndex + 1), [...placed, n.id]]; setHistory(nh); setHIndex(nh.length - 1); setBurst({ n: burst.n + 1, at: n.pos }); setToast(Date.now()); sfx.snap(); };
  const onDrop = (ok: boolean) => { setHot(false); if (ok) snap(); else sfx.undo(); };
  const undo = () => { if (hIndex > 0) { setHIndex(hIndex - 1); sfx.undo(); } }; const redo = () => { if (hIndex < history.length - 1) { setHIndex(hIndex + 1); sfx.snap(); } };
  const resetBuild = () => { setHistory([[]]); setHIndex(0); sfx.undo(); };
  const replay = () => { setHistory([[]]); setHIndex(0); setBoxOpen(false); setLit(false); setBlown(false); setWish(''); setWishSent(false); setPoke(0); setBurst({ n: 0, at: [0, 0, 0] }); setSt(DEF); go('intro'); };
  const onPoke = () => { setPoke((p) => p + 1); sfx.poke(); setBurst({ n: burst.n + 1, at: [0, 2.4, .6] }); };
  const capture = () => { const cv = document.querySelector('canvas'); if (!cv) return ''; try { return cv.toDataURL('image/png'); } catch { return ''; } };
  const openShare = () => { setShot(capture()); setModal('share'); };
  const download = () => { const a = document.createElement('a'); a.href = shot || capture(); a.download = 'venom-raghad.png'; a.click(); };
  const share = async () => { try { const url = shot || capture(); const blob = await (await fetch(url)).blob(); const file = new File([blob], 'venom-raghad.png', { type: 'image/png' }); if ((navigator as any).canShare?.({ files: [file] })) await (navigator as any).share({ files: [file], title: 'VENOM × RAGHAD' }); else download(); } catch { download(); } };
  const set = (k: keyof Studio, v: number | boolean) => setSt((s) => ({ ...s, [k]: v }));
  const randomize = () => setSt({ ...DEF, scale: .8 + Math.random() * .6, particles: 100 + Math.round(Math.random() * 300), spin: Math.random() * 2, glow: .6 + Math.random() * 1, light: .6 + Math.random() * 1, angle: Math.random() * 6.28, cam: 5 + Math.random() * 6 });

  if (loading) return <div className="loader"><div className="brand shimmer" style={{ fontSize: 40, letterSpacing: 8 }}>VENOM</div><div style={{ color: 'var(--dim)', letterSpacing: 4, fontSize: 13 }}>× RAGHAD — إصدار خاص</div><div className="ring" /><div className="bar"><div /></div></div>;
  if (!webgl) return <div className="fallback"><h1 className="shimmer" style={{ fontSize: 40 }}>كل عام وأنتِ بخير يا رغد ♡</h1><p className="en">Happy Birthday Raghad</p><p style={{ color: 'var(--silver)', maxWidth: 480, lineHeight: 2 }}>متصفحك لا يدعم الرسوم ثلاثية الأبعاد، لكن الهدية الحقيقية هي هذه الكلمات: كل عام وأنتِ الفرح نفسه.</p><button className="btn" onClick={() => window.location.reload()}>إعادة المحاولة</button></div>;
  const idx = SCENES.indexOf(scene); const next = STEPS[placed.length];
  const showStudio = scene !== 'intro';
  return <Boundary><div className="app-shell">
    <Canvas shadows dpr={[1, st.quality]} camera={{ position: [0, 1.2, 7.5], fov: 45 }} gl={{ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}>
      <Suspense fallback={null}><World scene={scene} placed={placed} boxOpen={boxOpen} lit={lit} blown={blown} wishSent={wishSent} poke={poke} burst={burst} onDrop={onDrop} onPoke={onPoke} controls={controls} hot={hot} onHot={setHot} st={st} /></Suspense>
    </Canvas>
    <div className="vignette" /><div className="grain" />
    <div className="topbar"><div className="brand">VENOM × RAGHAD<small>إصدار عيد الميلاد الخاص</small></div>
      <div className="dots">{SCENES.map((s, i) => <div key={s} className={`dot ${i === idx ? 'on' : i < idx ? 'done' : ''}`} />)}</div>
      <div className="left"><button className="icon-btn" onClick={() => setMuted((m) => !m)}>{muted ? '🔇 صامت' : '🔊 صوت'}</button></div></div>

    {showStudio && <div className="studio"><h4>🎛️ الاستوديو <span style={{ color: 'var(--accent)' }}>مباشر</span></h4>
      <div className="ctl"><label>المقياس <span>{st.scale.toFixed(2)}</span></label><input type="range" min={.6} max={1.6} step={.05} value={st.scale} onChange={(e) => set('scale', +e.target.value)} /></div>
      <div className="ctl"><label>الجسيمات <span>{st.particles}</span></label><input type="range" min={50} max={500} step={10} value={st.particles} onChange={(e) => set('particles', +e.target.value)} /></div>
      <div className="ctl"><label>سرعة الدوران <span>{st.spin.toFixed(1)}</span></label><input type="range" min={0} max={3} step={.1} value={st.spin} onChange={(e) => set('spin', +e.target.value)} /></div>
      <div className="ctl"><label>التوهج <span>{st.glow.toFixed(1)}</span></label><input type="range" min={.3} max={2} step={.1} value={st.glow} onChange={(e) => set('glow', +e.target.value)} /></div>
      <div className="ctl"><label>شدة الإضاءة <span>{st.light.toFixed(1)}</span></label><input type="range" min={.3} max={2} step={.1} value={st.light} onChange={(e) => set('light', +e.target.value)} /></div>
      <div className="ctl"><label>اتجاه الضوء <span>{Math.round(st.angle * 57)}°</span></label><input type="range" min={0} max={6.28} step={.05} value={st.angle} onChange={(e) => set('angle', +e.target.value)} /></div>
      <div className="ctl"><label>بعد الكاميرا <span>{st.cam.toFixed(1)}</span></label><input type="range" min={4} max={12} step={.5} value={st.cam} onChange={(e) => set('cam', +e.target.value)} /></div>
      <div className="ctl"><label>الجودة</label><select value={st.quality} onChange={(e) => set('quality', +e.target.value)}><option value={1}>منخفضة</option><option value={1.5}>متوسطة</option><option value={2}>عالية</option></select></div>
      <div className="toggles"><button className={`tg ${st.grid ? 'on' : ''}`} onClick={() => set('grid', !st.grid)}>شبكة</button><button className={`tg ${st.ghost ? 'on' : ''}`} onClick={() => set('ghost', !st.ghost)}>شبحي</button></div>
      <div className="acts"><button onClick={() => setSt(DEF)}>تعيين</button><button onClick={randomize}>عشوائي</button><button onClick={openShare}>تصدير</button></div>
    </div>}

    {scene === 'build' && next && <div className="stepcard"><div className="num">{placed.length + 1}</div><div className="txt"><h3>{next.name}</h3><p>{next.hint}</p><div className="dots">{STEPS.map((s, i) => <div key={s.id} className={`dot ${i === placed.length ? 'on' : i < placed.length ? 'done' : ''}`} />)}</div></div><div className="thumb">{next.icon}</div></div>}
    {toast > 0 && <div className="toast" key={toast}>أحسنتِ! ✨</div>}

    {scene === 'intro' && <div className="panel"><h1 className="shimmer">عيد ميلاد سعيد يا رغد ♡</h1><p>هُناك مفاجأة صغيرة صُنعت خصيصاً لأجلك… هل أنتِ مستعدة؟</p><div className="row"><button className="btn" onClick={() => { sfx.start(); go('gift'); }}>ابدئي المغامرة ✨</button></div></div>}
    {scene === 'gift' && <><div className="sticker handen" style={{ top: 90, right: 30, fontSize: 26, transform: 'rotate(-8deg)' }}>Favorite person ↘</div><div className="panel"><h2>صندوق هديتك</h2><p>اسحبي لتدوير الصندوق • مرّري العجلة للتكبير</p><div className="row">{!boxOpen ? <button className="btn" onClick={() => { setBoxOpen(true); sfx.open(); }}>افتحي صندوق هديتك 🎁</button> : <button className="btn warm" onClick={() => go('pieces')}>شاهدي ما بداخله ←</button>}</div></div></>}
    {scene === 'pieces' && <><div className="fan">{PHASES.map((p, i) => <div key={p.n} className="card" style={{ ['--r' as any]: `${(i - 3) * 7}deg`, ['--y' as any]: `${Math.abs(i - 3) * 8}px`, animationDelay: `${i * .06}s` }}><div className="n">{p.n}</div><div className="ic">{p.ic}</div><div className="lb">{p.lb}</div></div>)}</div><div className="panel"><h2>قطع الليغو</h2><p>{TOTAL} قطعة سوداء وفضية… كل واحدة تحمل جزءاً من القصة.</p><div className="row"><button className="btn" onClick={() => go('build')}>ابدئي تركيب فينوم 🧱</button></div></div></>}
    {scene === 'build' && <div className="panel"><div className="progress"><div style={{ width: `${progress}%` }} /></div><div className="meta"><span>{placed.length} من {TOTAL} قطعة</span><span>{progress}%</span></div><div className="row"><button className="btn" onClick={snap} disabled={placed.length === TOTAL}>ركّبي القطعة ✨</button><button className="btn ghost" onClick={undo} disabled={hIndex === 0}>تراجع</button><button className="btn ghost" onClick={redo} disabled={hIndex >= history.length - 1}>إعادة</button><button className="btn ghost" onClick={resetBuild} disabled={placed.length === 0}>من البداية</button></div><div className="hint">💡 اسحبي القطعة المضيئة إلى مكانها، أو اضغطي الزر</div></div>}
    {scene === 'reveal' && <div className="panel"><h1 className="shimmer">اكتمل البناء 100%</h1><p>لقد صنعتِ شيئاً مميزاً يا رغد… فينوم بنفسه جاء ليحتفل معك.</p><div className="row"><button className="btn warm" onClick={() => go('cake')}>إلى الكيكة 🎂</button></div><div className="hint">💡 اضغطي على فينوم لمفاجأة صغيرة</div></div>}
    {scene === 'cake' && <div className="panel"><h2>كل عام وأنتِ بخير يا رغد ♡</h2><p>فينوم يحمل كيكتك الخاصة — سوداء وفضية، تماماً كما تحبين.</p><div className="row"><button className="btn" onClick={() => go('wish')}>إلى الأمنية 🕯️</button></div></div>}
    {scene === 'wish' && <div className="panel"><h2>تمنّي أمنية ♡</h2>{!lit && <div className="row"><button className="btn warm" onClick={() => { setLit(true); sfx.light(); }}>أشعلي الشموع 🕯️</button></div>}{lit && !wishSent && <><textarea style={{ width: '100%', marginTop: 12, minHeight: 80, borderRadius: 12, background: 'rgba(5,5,7,.6)', border: '1px solid rgba(201,201,212,.3)', color: 'var(--bright)', fontFamily: 'inherit', fontSize: 15, padding: 12, direction: 'rtl', resize: 'none' }} value={wish} onChange={(e) => setWish(e.target.value)} placeholder="اكتبي أمنيتك هنا… (تبقى سرّك 🔒)" /><div className="row"><button className="btn" disabled={!wish.trim()} onClick={() => { setWishSent(true); sfx.wish(); }}>أرسلي أمنيتك إلى النجوم ✨</button></div></>}{wishSent && !blown && <><p>أمنيتك في طريقها إلى النجوم 🌠 والآن… انفخي الشموع!</p><div className="row"><button className="btn warm" onClick={() => { setBlown(true); sfx.open(); }}>انفخي الشموع 💨</button></div></>}{blown && <div className="row"><button className="btn" onClick={() => go('final')}>إلى الاحتفال 🎉</button></div>}</div>}
    {scene === 'final' && <>
      <div className="sticker handen" style={{ top: 80, right: 26, fontSize: 24, transform: 'rotate(-6deg)' }}>Favorite person ↘</div>
      <div className="sticker" style={{ bottom: 150, left: 26 }}><Cat black /></div><div className="sticker" style={{ bottom: 150, left: 74 }}><Cat black={false} /></div>
      <div className="sticker hand" style={{ top: 120, left: 30, color: 'var(--danger)', fontSize: 20, transform: 'rotate(6deg)' }}>my venom ♡</div>
      <div className="panel"><h1 className="shimmer">كل عام وأنتِ بخير يا رغد ♡</h1><div className="en">HAPPY BIRTHDAY RAGHAD</div><p>سنة جديدة تشبه قلبك — صافية ولامعة وقوية. كل عام وأنتِ الفرح نفسه، وكل عام ونحن نحتفل بك.</p>
        <div className="row"><button className="btn" onClick={replay}>إعادة التجربة 🔁</button><button className="btn ghost" onClick={onPoke}>أغيظي فينوم 😈</button></div></div>
      <div className="widgets"><button className="widget" onClick={() => { setLetterOpen(false); setModal('letter'); }}>✉️ اقرئي الرسالة</button><button className="widget" onClick={() => setModal('music')}>🎵 شغّلي الأغنية</button><button className="widget green" onClick={openShare}>📸 احفظي أو شاركي</button></div>
    </>}

    {modal === 'letter' && <div className="modal" onClick={() => setModal('')}><div className="box" onClick={(e) => e.stopPropagation()}><button className="close" onClick={() => setModal('')}>×</button>
      {!letterOpen ? <div style={{ textAlign: 'center' }}><div className="envelope" onClick={() => { setLetterOpen(true); sfx.open(); }}><div className="seal">🕷️</div></div><p style={{ marginTop: 14, color: 'var(--silver)' }}>اضغطي الظرف لفتح الرسالة</p></div>
      : <div className="letter"><h4>يا رغد،</h4>أدري إنكِ تحبين الأشياء اللي تُصنع باليد… لذا بنيتُ لكِ فينوم قطعة قطعة، مثلما تُبنى أجمل الأشياء في الحياة: بصبر وحب. كل سنة وأنتِ أقوى وألمع، وكل سنة وأنا أحتفل بكِ. هذه الهدية صغيرة، لكن قلبي فيها كبير.<div className="sig">— محبّك 🕷️</div></div>}
    </div></div>}
    {modal === 'music' && <div className="modal" onClick={() => setModal('')}><div className="box" onClick={(e) => e.stopPropagation()}><button className="close" onClick={() => setModal('')}>×</button>
      <div className={`ipod ${music.playing ? 'playing' : ''}`}><div className="screen"><div className="art">🕷️</div><div><div className="tt">لحن فينوم الحنون</div><div className="ar">VENOM × RAGHAD</div><div className="bar"><div /></div></div></div>
        <div className="wheel"><span style={{ top: 8, right: '50%', transform: 'translateX(50%)' }}>MENU</span><span style={{ bottom: 8, right: '50%', transform: 'translateX(50%)' }}>▶︎❚❚</span><span style={{ left: 10, top: '50%', transform: 'translateY(-50%)' }}>⏮</span><span style={{ right: 10, top: '50%', transform: 'translateY(-50%)' }}>⏭</span><div className="mid" onClick={music.toggle}>{music.playing ? '❚❚' : '▶'}</div></div></div>
      <p style={{ textAlign: 'center', marginTop: 12, color: 'var(--silver)', fontSize: 13 }}>اضغطي زر التشغيل في المنتصف</p></div></div>}
    {modal === 'share' && <div className="modal" onClick={() => setModal('')}><div className="box" onClick={(e) => e.stopPropagation()}><button className="close" onClick={() => setModal('')}>×</button>
      <div className="polaroid">{shot ? <img src={shot} alt="VENOM × RAGHAD" /> : <div style={{ height: 200, background: '#0d0d15', display: 'grid', placeItems: 'center', color: '#c9c9d4' }}>🕷️</div>}<div className="cap">كل عام وأنتِ بخير يا رغد ♡ — VENOM × RAGHAD</div></div>
      <div className="row"><button className="btn green" onClick={share}>احفظي أو شاركي</button><button className="btn ghost" onClick={download}>تحميل PNG</button></div></div></div>}
  </div></Boundary>;
}