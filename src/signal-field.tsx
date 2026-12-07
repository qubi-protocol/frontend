'use client';

import { useEffect, useRef, useState } from 'react';
import './signal-field.css';

const SHADER = /* wgsl */ `
struct Frame {
  size: vec2f,
  time: f32,
  scene: f32,
  focus: vec2f,
  threat: f32,
  speed: f32,
}

@group(0) @binding(0) var<uniform> frame: Frame;

const TAU: f32 = 6.28318530718;

@vertex
fn vertex(@builtin(vertex_index) index: u32) -> @builtin(position) vec4f {
  let corners = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  return vec4f(corners[index], 0.0, 1.0);
}

fn hash(p: vec2f) -> f32 {
  let q = fract(p * vec2f(123.34, 456.21));
  let mixed = q.x * (q.y + 45.32);
  return fract(mixed * (mixed + q.x + q.y));
}

fn rotate(p: vec2f, angle: f32) -> vec2f {
  let a = cos(angle);
  let b = sin(angle);
  return vec2f(a * p.x - b * p.y, b * p.x + a * p.y);
}

fn glow(distance: f32, width: f32) -> f32 {
  return exp(-abs(distance) * width);
}

fn pinpoints(p: vec2f, offset: vec2f, drift: vec2f, trail: f32) -> f32 {
  let cell = floor(p + offset);
  let a = hash(cell + vec2f(4.7, 81.0));
  let b = hash(cell + vec2f(16.1, 14.7));
  let center = vec2f(a, b) * 0.68 + vec2f(0.16);
  let delta = fract(p + offset) - center;
  let along = dot(delta, drift);
  let across = dot(delta, vec2f(-drift.y, drift.x));
  let core = exp(-380.0 * dot(delta, delta));
  let streak = exp(-760.0 * across * across - abs(along) * trail);
  let visible = smoothstep(0.7, 0.99, hash(cell + vec2f(17.9, 6.8)));
  return visible * (core + 0.23 * streak);
}

fn orbit(p: vec2f, radius: f32, phase: f32, thickness: f32) -> vec2f {
  let projected = rotate(p, 0.29) * vec2f(1.0, 1.5);
  let angle = atan2(projected.y, projected.x);
  let distance = length(projected) - radius;
  let segment = smoothstep(-0.28, 0.42, cos(angle * 3.0 + phase));
  let cut = smoothstep(-0.65, -0.22, cos(angle + phase * 0.3));
  let lineWidth = max(thickness, fwidth(distance) * 1.15);
  let line = (1.0 - smoothstep(lineWidth * 0.32, lineWidth * 1.32, abs(distance))) * segment * cut;
  return vec2f(line, glow(distance, 76.0) * segment * cut);
}

@fragment
fn fragment(@builtin(position) point: vec4f) -> @location(0) vec4f {
  let uv = point.xy / frame.size;
  let aspect = frame.size.x / frame.size.y;
  let position = (uv - frame.focus) * vec2f(aspect, 1.0);
  let radius = length(position);
  let radial = position / max(radius, 0.001);
  let time = frame.time;
  let threat = frame.threat;
  let scene = frame.scene;
  let hue = 0.5 + 0.5 * sin(scene * 1.13);
  let coolant = mix(vec3f(0.18, 0.65, 0.98), vec3f(0.1, 0.87, 0.8), hue);
  let main = mix(coolant, vec3f(1.0, 0.35, 0.17), threat);
  let accent = mix(vec3f(0.31, 0.23, 0.68), vec3f(0.68, 0.14, 0.19), threat);

  let horizon = rotate(position - vec2f(-0.04, 0.11), -0.4) * vec2f(1.9, 5.3);
  let mist = exp(-dot(horizon, horizon));
  let cloudPosition = position - vec2f(0.12, -0.08);
  let cloud = exp(-dot(cloudPosition, cloudPosition) * 5.0);
  var color = vec3f(0.008, 0.015, 0.032) + 0.16 * accent * mist + 0.064 * main * cloud;

  let far = pinpoints(uv * vec2f(aspect * 102.0, 102.0), vec2f(1.7, 5.9), radial, 30.0);
  color += (0.17 * far) * mix(vec3f(0.65, 0.77, 0.97), main, 0.45);

  for (var i = 0; i < 5; i += 1) {
    let phase = f32(i) / 5.0;
    let z = fract(phase - time * (0.071 + threat * 0.026) * frame.speed);
    let fade = smoothstep(0.008, 0.14, z) * (1.0 - smoothstep(0.7, 0.99, z));
    let grid = position / (z * 1.58 + 0.15) * (12.0 + f32(i) * 1.3);
    let star = pinpoints(grid, vec2f(51.0 * phase + 3.7, 87.0 * phase + 2.9), radial, 11.0 + z * 29.0);
    color += 0.32 * fade * star * mix(main, vec3f(0.84, 0.93, 1.0), 0.64);
  }

  let approach = 0.1 + 0.08 * sin(scene * 0.87);
  let gridProjection = rotate(position, 0.29) * vec2f(1.0, 1.5);
  let aperture = length(gridProjection);
  let polar = atan2(gridProjection.y, gridProjection.x);
  let accelerator = clamp(1.0 - abs(scene - 2.0), 0.0, 1.0);
  let spin = time * frame.speed * accelerator;
  let rings = orbit(position, 0.128 + approach * 0.12, 0.8 + scene + spin * 2.1, 0.00165);
  let fine = orbit(position - vec2f(0.015, -0.005), 0.179, -0.4 + scene - spin * 1.7, 0.00075);
  color += main * (0.55 * rings.x + 0.18 * rings.y + 0.22 * fine.x);
  color += accent * 0.11 * glow(aperture - 0.2, 11.0);
  let core = glow(aperture - 0.041, 98.0) * (0.72 + 0.12 * cos(polar * 2.0 + scene));
  color += 0.25 * mix(main, vec3f(0.93, 0.97, 1.0), 0.38) * core;
  let ticks = pow(max(0.0, cos(polar * 29.0)), 33.0);
  color += main * 0.33 * ticks * glow(aperture - 0.231, 250.0);
  let collider = orbit(position, 0.239, spin * 2.7, 0.0011);
  let packets = pow(max(0.0, cos(polar * 2.0 - spin * 5.0)), 48.0);
  let packetGlow = packets * glow(aperture - 0.239, 195.0);
  color += accelerator * (main * (0.33 * collider.x + 0.13 * collider.y) + vec3f(0.48, 0.78, 1.0) * 0.6 * packetGlow);

  for (var i = 0; i < 5; i += 1) {
    let offset = f32(i) / 5.0;
    let passage = fract(offset + time * (0.052 + threat * 0.024) * frame.speed);
    let distance = 0.11 + passage * passage * 0.79;
    let bend = vec2f(-0.21, 0.1) * passage * passage;
    let fade = smoothstep(0.03, 0.24, passage) * (1.0 - smoothstep(0.78, 0.99, passage));
    let arcs = orbit(position - bend, distance, offset * TAU + scene * 0.3, 0.0008 + passage * 0.0007);
    color += mix(main, accent, passage * 0.37) * fade * (0.42 * arcs.x + 0.079 * arcs.y);
  }

  let route = abs(position.y - 0.24 * position.x * position.x - 0.092 * position.x);
  let traces = exp(-125.0 * route) * smoothstep(0.02, 0.16, -position.x) * (1.0 - smoothstep(0.18, 0.87, -position.x));
  let segments = 0.52 + 0.48 * sin(position.x * 86.0 - time * 4.0 * frame.speed);
  color += main * traces * (0.04 + 0.1 * segments);

  let vignette = 1.0 - 0.52 * smoothstep(0.38, 0.91, length((uv - 0.5) * vec2f(0.98, 1.05)));
  let textShade = mix(0.46, 1.0, smoothstep(-0.54, -0.02, position.x));
  let finalColor = color * vignette * textShade;
  return vec4f(finalColor / (vec3f(1.0) + finalColor * 0.34), 1.0);
}
`;

const DEVICE_RENDER_SCALE = 1.5;
const PIXEL_BUDGET = 1_250_000;

function framePosition(style: CSSStyleDeclaration, name: 'x' | 'y', fallback: number): number {
  const raw = Number.parseFloat(style.getPropertyValue(`--signal-focus-${name}`));
  const defaultPosition = Number.parseFloat(style.getPropertyValue(`--signal-default-${name}`));
  const value = Number.isFinite(raw) ? raw : Number.isFinite(defaultPosition) ? defaultPosition : fallback;
  return Math.min(1, Math.max(0, value));
}

function sceneIndex(value: number): number {
  return Number.isFinite(value) ? Math.min(64, Math.max(0, value)) : 0;
}

interface SignalFieldProps {
  scene?: number;
  danger?: boolean;
  reducedMotion?: boolean;
}

export function SignalField({ scene = 0, danger = false, reducedMotion = false }: SignalFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef<(() => void) | null>(null);
  const settingsRef = useRef({ scene: sceneIndex(scene), danger, reducedMotion });
  const [renderer, setRenderer] = useState<'fallback' | 'webgpu'>('fallback');

  useEffect(() => {
    settingsRef.current = { scene: sceneIndex(scene), danger, reducedMotion };
    drawRef.current?.();
  }, [scene, danger, reducedMotion]);

  useEffect(() => {
    const element = canvasRef.current;
    const gpu = navigator.gpu;
    if (!element || !gpu) return;
    const canvas = element;

    const interactionArea: HTMLElement = canvas.closest('figure') ?? canvas.parentElement?.parentElement ?? canvas;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let device: GPUDevice | undefined;
    let context: GPUCanvasContext | undefined;
    let uniforms: GPUBuffer | undefined;
    let pipeline: GPURenderPipeline | undefined;
    let group: GPUBindGroup | undefined;
    let observer: ResizeObserver | undefined;
    let visibilityObserver: IntersectionObserver | undefined;
    let animation: number | undefined;
    let disposed = false;
    let ready = false;
    let rendering = false;
    let visible = true;
    let clock = 0;
    let previous: number | undefined;
    let phase = settingsRef.current.scene;
    let heat = settingsRef.current.danger ? 1 : 0;
    let focus: [number, number] = [0.67, 0.49];
    let steerX = 0;
    let steerY = 0;
    let targetX = 0;
    let targetY = 0;
    const frame = new Float32Array(8);

    function stopFrame() {
      if (animation !== undefined) cancelAnimationFrame(animation);
      animation = undefined;
      previous = undefined;
    }

    function release() {
      ready = false;
      stopFrame();
      uniforms?.destroy();
      uniforms = undefined;
      context?.unconfigure();
      context = undefined;
      device?.destroy();
      device = undefined;
    }

    function useFallback() {
      release();
      if (!disposed) setRenderer('fallback');
    }

    function updateSize() {
      const bounds = canvas.getBoundingClientRect();
      const scale = Math.min(window.devicePixelRatio || 1, DEVICE_RENDER_SCALE,
        Math.sqrt(PIXEL_BUDGET / Math.max(1, bounds.width * bounds.height)));
      if (bounds.width > 0 && bounds.height > 0) {
        const width = Math.max(1, Math.round(bounds.width * scale));
        const height = Math.max(1, Math.round(bounds.height * scale));
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
      }
      const style = getComputedStyle(canvas);
      focus = [framePosition(style, 'x', 0.67), framePosition(style, 'y', 0.49)];
      schedule();
    }

    function schedule() {
      if (!ready || !visible || document.hidden || animation !== undefined) return;
      animation = requestAnimationFrame(draw);
    }

    function draw(now: number) {
      animation = undefined;
      if (!ready || !visible || document.hidden || !device || !context || !uniforms || !pipeline || !group) {
        previous = undefined;
        return;
      }

      const settings = settingsRef.current;
      const staticMotion = settings.reducedMotion || motionQuery.matches;
      const elapsed = previous === undefined ? 0 : Math.min(0.05, (now - previous) / 1000);
      const blend = staticMotion ? 1 : 1 - Math.exp(-elapsed * 4.8);
      previous = staticMotion ? undefined : now;
      phase += (settings.scene - phase) * blend;
      heat += ((settings.danger ? 1 : 0) - heat) * blend;
      steerX = staticMotion ? 0 : steerX + (targetX - steerX) * blend;
      steerY = staticMotion ? 0 : steerY + (targetY - steerY) * blend;
      if (!staticMotion) clock += elapsed;

      frame.set([canvas.width, canvas.height, staticMotion ? 0 : clock,
        phase, focus[0] + steerX, focus[1] + steerY, heat, staticMotion ? 0 : 1]);

      try {
        device.queue.writeBuffer(uniforms, 0, frame);
        const encoder = device.createCommandEncoder();
        const pass = encoder.beginRenderPass({
          colorAttachments: [{
            view: context.getCurrentTexture().createView(),
            loadOp: 'clear',
            storeOp: 'store',
            clearValue: { r: 0.008, g: 0.015, b: 0.032, a: 1 },
          }],
        });
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, group);
        pass.draw(3);
        pass.end();
        device.queue.submit([encoder.finish()]);
        if (!rendering) {
          rendering = true;
          setRenderer('webgpu');
        }
        if (!staticMotion) schedule();
      } catch {
        useFallback();
      }
    }

    function handleVisibility() {
      if (document.hidden || !visible) stopFrame();
      else schedule();
    }

    function steer(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || settingsRef.current.reducedMotion || motionQuery.matches) return;
      const { left, top, width, height } = interactionArea.getBoundingClientRect();
      if (!width || !height) return;
      targetX = ((event.clientX - left) / width - 0.5) * 0.062;
      targetY = ((event.clientY - top) / height - 0.5) * 0.048;
    }

    function center() {
      targetX = 0;
      targetY = 0;
    }

    async function start() {
      try {
        const adapter = await gpu.requestAdapter({ powerPreference: 'low-power' });
        if (disposed || !adapter) return;
        const candidate = await adapter.requestDevice();
        if (disposed) {
          candidate.destroy();
          return;
        }
        device = candidate;
        void candidate.lost.then(() => {
          if (!disposed && candidate === device) useFallback();
        });
        const canvasContext = canvas.getContext('webgpu');
        if (!canvasContext) {
          useFallback();
          return;
        }
        context = canvasContext;
        const format = gpu.getPreferredCanvasFormat();
        const module = candidate.createShaderModule({ code: SHADER });
        const renderPipeline = await candidate.createRenderPipelineAsync({
          layout: 'auto',
          vertex: { module, entryPoint: 'vertex' },
          fragment: { module, entryPoint: 'fragment', targets: [{ format }] },
          primitive: { topology: 'triangle-list' },
        });
        if (disposed || candidate !== device) return;
        pipeline = renderPipeline;

        uniforms = candidate.createBuffer({
          size: frame.byteLength,
          usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });
        group = candidate.createBindGroup({
          layout: renderPipeline.getBindGroupLayout(0),
          entries: [{ binding: 0, resource: { buffer: uniforms } }],
        });
        canvasContext.configure({ device: candidate, format, alphaMode: 'opaque' });
        ready = true;
        updateSize();
      } catch {
        if (!disposed) useFallback();
      }
    }

    drawRef.current = schedule;
    motionQuery.addEventListener('change', schedule);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('resize', updateSize);
    interactionArea.addEventListener('pointermove', steer, { passive: true });
    interactionArea.addEventListener('pointerleave', center);
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateSize);
      observer.observe(canvas);
    }
    if (typeof IntersectionObserver !== 'undefined') {
      visibilityObserver = new IntersectionObserver(([entry]) => {
        visible = entry?.isIntersecting ?? false;
        handleVisibility();
      });
      visibilityObserver.observe(canvas);
    }
    void start();

    return () => {
      disposed = true;
      drawRef.current = null;
      observer?.disconnect();
      visibilityObserver?.disconnect();
      motionQuery.removeEventListener('change', schedule);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', updateSize);
      interactionArea.removeEventListener('pointermove', steer);
      interactionArea.removeEventListener('pointerleave', center);
      release();
    };
  }, []);

  return (
    <div className="signal-field" data-renderer={renderer} data-danger={danger ? 'true' : 'false'}>
      <div className="signal-field__fallback" aria-hidden="true">
        <div className="signal-field__rings"><i /><i /><i /></div>
      </div>
      <canvas className="signal-field__canvas" ref={canvasRef} aria-hidden="true" />
      <div className="signal-field__callouts" aria-hidden="true" />
      <span className="signal-field__renderer">{renderer === 'webgpu' ? 'WebGPU' : 'Static view'}</span>
    </div>
  );
}
