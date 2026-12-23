'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { outlines } from '@/lib/outlines';

function paintMark(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const side = Math.min(canvas.width, canvas.height);
  const scale = side / 4.5;
  ctx.setTransform(scale, 0, 0, -scale, canvas.width / 2, canvas.height / 2);
  ctx.clearRect(
    -canvas.width / scale,
    -canvas.height / scale,
    (2 * canvas.width) / scale,
    (2 * canvas.height) / scale,
  );
  const fill = ctx.createLinearGradient(-1.4, 1.5, 1.35, -1.4);
  fill.addColorStop(0, '#fbfcff');
  fill.addColorStop(0.35, '#a5aaba');
  fill.addColorStop(0.61, '#e1e4ed');
  fill.addColorStop(1, '#777d8b');
  ctx.fillStyle = fill;
  for (const path of outlines) {
    ctx.beginPath();
    ctx.moveTo(...path[0]);
    for (const point of path.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fill();
  }
}

const smooth = (points) =>
  points.map(([x, y], i) => {
    const p = points[(i + points.length - 1) % points.length];
    const q = points[(i + 1) % points.length];
    return [(p[0] + 4 * x + q[0]) / 6, (p[1] + 4 * y + q[1]) / 6];
  });

function orientation(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function triangles(points) {
  const indices = points.map((_, i) => i);
  const faces = [];
  while (indices.length > 3) {
    const ear = indices.findIndex((b, i) => {
      const a = indices[(i - 1 + indices.length) % indices.length];
      const c = indices[(i + 1) % indices.length];
      const [u, v, w] = [points[a], points[b], points[c]];
      return (
        orientation(u, v, w) > 1e-8 &&
        !indices.some((k) => {
          const p = points[k];
          return (
            k !== a &&
            k !== b &&
            k !== c &&
            orientation(u, v, p) > 1e-8 &&
            orientation(v, w, p) > 1e-8 &&
            orientation(w, u, p) > 1e-8
          );
        })
      );
    });
    if (ear < 0) throw new Error('Could not triangulate an outline');
    faces.push(
      indices[(ear - 1 + indices.length) % indices.length],
      indices[ear],
      indices[(ear + 1) % indices.length],
    );
    indices.splice(ear, 1);
  }
  return faces.concat(indices);
}

function makeMesh() {
  const mesh = [];
  const rings = [
    [0.065, -0.22, 0, -1],
    [0.029, -0.208, 0.59, -0.81],
    [0.008, -0.185, 0.88, -0.47],
    [0, -0.15, 1, 0],
    [0, 0.15, 1, 0],
    [0.008, 0.185, 0.88, 0.47],
    [0.029, 0.208, 0.59, 0.81],
    [0.065, 0.22, 0, 1],
  ];
  for (const outline of outlines) {
    const points = smooth(smooth(outline));
    const normals = points.map((_, i) => {
      const before = points[(i - 1 + points.length) % points.length];
      const after = points[(i + 1) % points.length];
      const dx = after[0] - before[0];
      const dy = after[1] - before[1];
      const length = Math.hypot(dx, dy);
      return [dy / length, -dx / length];
    });
    const coords = rings.map(([inset, z, nSide, nZ]) =>
      points.map(([x, y], i) => {
        const [nx, ny] = normals[i];
        return [x - inset * nx, y - inset * ny, z, nx * nSide, ny * nSide, nZ];
      }),
    );
    for (let ring = 1; ring < coords.length; ring++) {
      const previous = coords[ring - 1];
      const current = coords[ring];
      for (let i = 0; i < points.length; i++) {
        const next = (i + 1) % points.length;
        mesh.push(
          ...previous[i],
          ...previous[next],
          ...current[i],
          ...current[i],
          ...previous[next],
          ...current[next],
        );
      }
    }
    for (const front of [coords[0], coords.at(-1)]) {
      const face = front.map((point) => point.slice(0, 2));
      for (const index of triangles(face)) mesh.push(...front[index]);
    }
  }
  return new Float32Array(mesh);
}

const VERTEX_SHADER = [
  'attribute vec3 pos; attribute vec3 normal;',
  'uniform vec3 spin; uniform float aspect;',
  'varying vec3 nrm; varying vec3 point;',
  'vec3 rotate(vec3 p){',
  '  float c=cos(spin.z),s=sin(spin.z); p.xy=mat2(c,s,-s,c)*p.xy;',
  '  c=cos(spin.x);s=sin(spin.x);p.yz=mat2(c,s,-s,c)*p.yz;',
  '  c=cos(spin.y);s=sin(spin.y);p.xz=mat2(c,-s,s,c)*p.xz;',
  '  return p;',
  '}',
  'void main(){',
  '  point=rotate(pos); nrm=rotate(normal);',
  '  float scale=3.20;',
  '  gl_Position=vec4(point.x*scale/aspect,point.y*scale,3.8-point.z,5.5-point.z);',
  '}',
].join('\n');

const FRAGMENT_SHADER = [
  'precision mediump float;',
  'varying vec3 nrm; varying vec3 point;',
  'void main(){',
  '  vec3 N=normalize(nrm); vec3 V=normalize(vec3(0.,0.,5.5)-point); vec3 R=reflect(-V,N);',
  '  float band=R.y + .31*R.x;',
  '  float key=exp(-pow((band-.48)/.37,2.));',
  '  float shine=exp(-pow((band+.24)/.125,2.));',
  '  float rim=pow(max(0.,1.-dot(N,V)),2.);',
  '  float side=max(dot(N,normalize(vec3(-.63,.67,.63))),0.);',
  '  float spec=pow(max(0.,dot(R,normalize(vec3(-.39,.64,.73)))),22.);',
  '  vec3 base=vec3(.29,.31,.37)+vec3(.54,.55,.56)*key+vec3(.26,.28,.34)*shine;',
  '  vec3 col=base+vec3(.18)*side+vec3(.11,.15,.22)*rim+vec3(.32)*spec;',
  '  gl_FragColor=vec4(min(col,vec3(.98)),1.);',
  '}',
].join('\n');

function buildWebGLRenderer(model) {
  const gl = model.getContext('webgl', { alpha: true, antialias: true });
  if (!gl) throw new Error('WebGL unavailable');
  const program = gl.createProgram();

  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader));
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }

  attach(gl.VERTEX_SHADER, VERTEX_SHADER);
  attach(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program));
  }
  gl.useProgram(program);

  const buffer = makeMesh();
  const glBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, glBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, buffer, gl.STATIC_DRAW);

  for (const [name, offset] of [
    ['pos', 0],
    ['normal', 12],
  ]) {
    const attribute = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, 24, offset);
  }

  const aspect = gl.getUniformLocation(program, 'aspect');
  const spin = gl.getUniformLocation(program, 'spin');
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  return {
    draw(x, y, z) {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.8);
      const width = Math.max(1, Math.round(model.clientWidth * dpr));
      const height = Math.max(1, Math.round(model.clientHeight * dpr));
      if (model.width !== width || model.height !== height) {
        model.width = width;
        model.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(aspect, width / height);
      gl.uniform3f(spin, x, y, z);
      gl.drawArrays(gl.TRIANGLES, 0, buffer.length / 6);
    },
    dispose() {
      gl.deleteBuffer(glBuffer);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

function buildCanvasRenderer(stage, model, fallback) {
  const ctx = fallback.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const profiles = [
    [0.055, -0.23],
    [0, -0.16],
    [0, 0.16],
    [0.055, 0.23],
  ];
  const shapes = outlines.map((outline) => {
    const path = smooth(smooth(outline)).filter((_, index) => index % 2 === 0);
    const normals = path.map((_, i) => {
      const a = path[(i - 1 + path.length) % path.length];
      const b = path[(i + 1) % path.length];
      const x = b[0] - a[0];
      const y = b[1] - a[1];
      const norm = Math.hypot(x, y) || 1;
      return [y / norm, -x / norm];
    });
    return profiles.map(([inset, z]) =>
      path.map(([x, y], index) => [
        x - normals[index][0] * inset,
        y - normals[index][1] * inset,
        z,
      ]),
    );
  });

  model.hidden = true;
  fallback.hidden = false;

  let lastWidth, lastHeight, lastX, lastY, lastZ;

  return (angleX, angleY, angleZ) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.55);
    const width = Math.max(1, Math.round(stage.clientWidth * dpr));
    const height = Math.max(1, Math.round(stage.clientHeight * dpr));
    const changed = width !== lastWidth || height !== lastHeight;
    if (
      !changed &&
      Math.abs(angleX - lastX) + Math.abs(angleY - lastY) + Math.abs(angleZ - lastZ) < 0.003
    ) {
      return;
    }
    if (changed) {
      fallback.width = width;
      fallback.height = height;
    }
    [lastWidth, lastHeight, lastX, lastY, lastZ] = [width, height, angleX, angleY, angleZ];

    const [sx, sy, sz] = [Math.sin(angleX), Math.sin(angleY), Math.sin(angleZ)];
    const [cx, cy, cz] = [Math.cos(angleX), Math.cos(angleY), Math.cos(angleZ)];

    function rotate([x, y, z]) {
      const x1 = x * cz - y * sz;
      const y1 = x * sz + y * cz;
      const y2 = y1 * cx - z * sx;
      const z2 = y1 * sx + z * cx;
      return [x1 * cy + z2 * sy, y2, z2 * cy - x1 * sy];
    }

    function project([x, y, z]) {
      const scale = (height * 1.66) / (5.5 - z);
      return [width / 2 + x * scale, height / 2 - y * scale];
    }

    function faceNormal(a, b, c) {
      const u = b.map((point, i) => point - a[i]);
      const v = c.map((point, i) => point - a[i]);
      return [
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
      ];
    }

    const faces = [];
    const faceDirection = rotate([0, 0, 1])[2];
    for (const shape of shapes) {
      const spun = shape.map((ring) => ring.map(rotate));
      const face = faceDirection >= 0 ? spun.at(-1) : spun[0];
      faces.push({
        depth: face.reduce((d, p) => d + p[2], 0) / face.length,
        points: face,
        cap: true,
      });
      for (let r = 1; r < spun.length; r++) {
        const a = spun[r - 1];
        const b = spun[r];
        for (let i = 0; i < a.length; i++) {
          const j = (i + 1) % a.length;
          const normal = faceNormal(a[i], a[j], b[i]);
          if (normal[2] <= 0) continue;
          const size = Math.hypot(...normal) || 1;
          const light = Math.max(
            0,
            (-0.43 * normal[0] + 0.65 * normal[1] + 0.61 * normal[2]) / size,
          );
          const metal = Math.round(67 + 140 * light + (r === 2 ? 0 : 22));
          faces.push({
            depth: (a[i][2] + a[j][2] + b[i][2] + b[j][2]) / 4,
            points: [a[i], a[j], b[j], b[i]],
            fill: `rgb(${metal},${Math.min(255, metal + 6)},${Math.min(255, metal + 20)})`,
          });
        }
      }
    }

    faces.sort((a, b) => a.depth - b.depth);
    const drift = sy * width * 0.12;
    const gradient = ctx.createLinearGradient(
      width * 0.23 + drift,
      height * 0.13,
      width * 0.78 + drift,
      height * 0.88,
    );
    gradient.addColorStop(0, '#fbfcff');
    gradient.addColorStop(0.35, '#a0a6b5');
    gradient.addColorStop(0.49, '#c4cad6');
    gradient.addColorStop(0.61, '#e8e9f1');
    gradient.addColorStop(1, '#888fa1');

    ctx.clearRect(0, 0, width, height);
    ctx.lineWidth = 0.9;
    ctx.lineJoin = 'round';
    for (const face of faces) {
      ctx.beginPath();
      const points = face.points.map(project);
      ctx.moveTo(...points[0]);
      for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
      ctx.closePath();
      ctx.fillStyle = face.cap ? gradient : face.fill;
      ctx.fill();
      if (!face.cap) {
        ctx.strokeStyle = face.fill;
        ctx.stroke();
      }
    }
  };
}

export function HeroLogo3D() {
  const trackRef = useRef(null);
  const stageRef = useRef(null);
  const modelRef = useRef(null);
  const fallbackRef = useRef(null);
  const hintRef = useRef(null);
  const progressRef = useRef(null);

  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    const model = modelRef.current;
    const fallback = fallbackRef.current;
    const hint = hintRef.current;
    const progress = progressRef.current;
    const header = document.querySelector('.site-header');

    if (!track || !stage || !model || !fallback || !hint || !progress) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let render;
    let disposeWebGL;
    let visible = true;
    let initialized = false;
    let canvasFallbackActive = false;
    let disposed = false;
    let pointer;
    let dragX = 0;
    let dragY = 0;
    let velX = 0;
    let velY = 0;
    let liveX = 0.16;
    let liveY = -0.37;
    let liveZ = -0.1;
    let lastTime = 0;
    let frame = 0;
    let scrollProgress = 0;

    function markInteracted() {
      if (!stage.dataset.interacted) stage.dataset.interacted = 'true';
    }

    function resetRotation() {
      dragX = 0;
      dragY = 0;
      velX = 0;
      velY = 0;
      schedule();
    }

    function clampDragY(value) {
      return Math.max(-1.15, Math.min(1.15, value));
    }

    function resizeFallback() {
      fallback.width = Math.max(1, Math.round(stage.clientWidth));
      fallback.height = Math.max(1, Math.round(stage.clientHeight));
      paintMark(fallback);
    }

    function showFallback() {
      render = undefined;
      disposeWebGL = undefined;
      fallback.hidden = false;
      model.hidden = true;
      delete stage.dataset.render;
      stage.removeAttribute('tabindex');
      stage.setAttribute('aria-label', 'Solosis logo');
      hint.hidden = true;
      resizeFallback();
    }

    function installCanvasRenderer() {
      if (disposed || canvasFallbackActive) return;
      canvasFallbackActive = true;
      disposeWebGL = undefined;
      try {
        render = buildCanvasRenderer(stage, model, fallback);
        stage.dataset.render = 'canvas3d';
        schedule();
      } catch (error) {
        console.info('Solosis model uses the static logo.', error.message);
        showFallback();
      }
    }

    function initializeModel() {
      if (initialized) return;
      initialized = true;
      try {
        const webgl = buildWebGLRenderer(model);
        render = webgl.draw;
        disposeWebGL = webgl.dispose;
        fallback.hidden = true;
        model.hidden = false;
        stage.dataset.render = 'webgl';
      } catch {
        installCanvasRenderer();
      }
    }

    function schedule() {
      if (!disposed && !frame) {
        frame = requestAnimationFrame(draw);
      }
    }

    function draw(time) {
      frame = 0;
      if (disposed) return;

      const dt = lastTime ? Math.min(0.05, Math.max(0.001, (time - lastTime) / 1000)) : 1 / 60;
      lastTime = time;

      const headerHeight = header ? header.offsetHeight : 0;
      const remaining = Math.max(1, track.offsetHeight - track.firstElementChild.offsetHeight);
      scrollProgress = Math.min(
        1,
        Math.max(0, (headerHeight - track.getBoundingClientRect().top) / remaining),
      );
      progress.style.transform = `scaleX(${0.12 + 0.88 * scrollProgress})`;

      if (!visible) {
        lastTime = 0;
        return;
      }
      initializeModel();
      if (!render) return;

      if (!pointer && !reduce.matches) {
        const damping = Math.exp(-6.5 * dt);
        if (Math.abs(velX) > 0.001 || Math.abs(velY) > 0.001) {
          dragX += velX * dt;
          dragY = clampDragY(dragY + velY * dt);
          if (dragY === -1.15 || dragY === 1.15) velY = 0;
          velX *= damping;
          velY *= damping;
        } else {
          velX = 0;
          velY = 0;
        }
      }

      const idle = reduce.matches || pointer ? 0 : Math.sin(time / 1800) * 0.075;
      const twist = reduce.matches ? 0 : scrollProgress;
      const goalX = 0.16 - twist * 0.44 + dragY;
      const goalY = -0.37 + twist * 1.3 + dragX + idle;
      const goalZ = -0.1 + twist * 0.32;
      const ease = reduce.matches ? 1 : 1 - Math.exp(-7.5 * dt);

      liveX += (goalX - liveX) * ease;
      liveY += (goalY - liveY) * ease;
      liveZ += (goalZ - liveZ) * ease;

      render(liveX, liveY, liveZ);
      if (!reduce.matches) schedule();
    }

    function onContextLost() {
      if (disposed) return;
      installCanvasRenderer();
    }

    function onPointerDown(event) {
      if (!render || !event.isPrimary || event.button !== 0) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, t: performance.now() };
      velX = 0;
      velY = 0;
      stage.setPointerCapture(event.pointerId);
    }

    function onPointerMove(event) {
      if (pointer?.id !== event.pointerId) return;
      const now = performance.now();
      const moveDt = Math.max(0.004, (now - pointer.t) / 1000);
      const stepX = (event.clientX - pointer.x) * 0.012;
      const stepY = (event.clientY - pointer.y) * 0.009;
      dragX += stepX;
      dragY = clampDragY(dragY + stepY);
      velX = Math.max(-14, Math.min(14, stepX / moveDt));
      velY = Math.max(-10, Math.min(10, stepY / moveDt));
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.t = now;
      if (Math.abs(stepX) > 0.001 || Math.abs(stepY) > 0.001) markInteracted();
      schedule();
    }

    function onPointerCancel() {
      pointer = undefined;
      velX = 0;
      velY = 0;
    }

    function onLostPointerCapture() {
      if (pointer && performance.now() - pointer.t > 90) {
        velX = 0;
        velY = 0;
      }
      pointer = undefined;
      schedule();
    }

    function onDoubleClick() {
      if (!render) return;
      resetRotation();
    }

    function onKeyDown(event) {
      if (!render) return;
      if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        resetRotation();
        return;
      }
      const keys = {
        ArrowLeft: [-0.2, 0],
        ArrowRight: [0.2, 0],
        ArrowUp: [0, -0.15],
        ArrowDown: [0, 0.15],
      };
      if (!keys[event.key]) return;
      event.preventDefault();
      velX = 0;
      velY = 0;
      dragX += keys[event.key][0];
      dragY = clampDragY(dragY + keys[event.key][1]);
      markInteracted();
      schedule();
    }

    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) lastTime = 0;
      schedule();
    });
    intersectionObserver.observe(stage);

    const resizeObserver = new ResizeObserver(() => {
      if (initialized && !render) resizeFallback();
      schedule();
    });
    resizeObserver.observe(stage);

    window.addEventListener('scroll', schedule, { passive: true });
    reduce.addEventListener('change', schedule);
    stage.addEventListener('pointerdown', onPointerDown);
    stage.addEventListener('pointermove', onPointerMove);
    stage.addEventListener('pointercancel', onPointerCancel);
    stage.addEventListener('lostpointercapture', onLostPointerCapture);
    stage.addEventListener('dblclick', onDoubleClick);
    stage.addEventListener('keydown', onKeyDown);
    model.addEventListener('webglcontextlost', onContextLost);

    schedule();

    return () => {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('scroll', schedule);
      reduce.removeEventListener('change', schedule);
      stage.removeEventListener('pointerdown', onPointerDown);
      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointercancel', onPointerCancel);
      stage.removeEventListener('lostpointercapture', onLostPointerCapture);
      stage.removeEventListener('dblclick', onDoubleClick);
      stage.removeEventListener('keydown', onKeyDown);
      model.removeEventListener('webglcontextlost', onContextLost);
      disposeWebGL?.();
    };
  }, []);

  return (
    <div className="hero-track" id="hero-track" ref={trackRef}>
      <div className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">Independent software studio</p>
            <h1 id="home-title">
              Software that
              <br />
              feels simple.
            </h1>
            <p>
              We design and build websites, apps, and internal tools around how people actually use
              them.
            </p>
            <div className="actions">
              <Link className="button invert" href="/services">
                Explore services
              </Link>
              <Link className="button secondary" href="/contact">
                Start a project
              </Link>
            </div>
          </div>
          <figure
            className="figure"
            ref={stageRef}
            tabIndex={0}
            aria-label="Interactive 3D Solosis logo. Scroll, drag or use the arrow keys to rotate. Double-click or press R to reset."
            aria-describedby="model-hint"
          >
            <canvas id="model" ref={modelRef} aria-hidden="true" />
            <canvas id="model-fallback" ref={fallbackRef} aria-hidden="true" />
            <figcaption className="model-hint" id="model-hint" ref={hintRef}>
              Scroll or drag to rotate
            </figcaption>
          </figure>
        </div>
        <div className="wrap hero-foot">
          <span>Solosis Software</span>
          <div className="progress" aria-hidden="true">
            <span id="progress" ref={progressRef} />
          </div>
        </div>
      </div>
    </div>
  );
}
