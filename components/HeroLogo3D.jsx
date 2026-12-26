'use client';

import { useEffect, useRef } from 'react';
import { outlines } from '@/lib/outlines';
import { smooth, triangles } from '@/lib/geometry';
import { FxButton } from '@/components/FxButton';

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
  return mesh;
}

// Deterministic pseudo-random in [0,1) from a point, so the dissolve pattern is
// identical on every load rather than reshuffling on each mount.
function hash(x, y, z) {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

// Expands the plain triangle soup into per-vertex attributes that also carry
// the triangle's centroid and a stable random seed. Both are constant across a
// triangle's three vertices, which is what lets the vertex shader move each
// shard as one rigid piece.
//
// Each shard also carries a `corner` coordinate: the three corners of an
// equilateral triangle whose inscribed circle has radius 1. The vertex shader
// grows that triangle into a camera-facing sprite and the fragment shader cuts
// a circle out of it, which is what turns every shard into a round spore.
//
// Layout per vertex: pos(3) normal(3) shardCenter(3) seed(3) corner(2)
//                  = 14 floats, 56 bytes.
const SPRITE_CORNERS = [
  [0, 2],
  [-Math.sqrt(3), -1],
  [Math.sqrt(3), -1],
];

function makeDissolveMesh() {
  const base = makeMesh();
  const vertexCount = base.length / 6;
  const out = new Float32Array(vertexCount * 14);

  for (let triangle = 0; triangle < vertexCount; triangle += 3) {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let k = 0; k < 3; k++) {
      cx += base[(triangle + k) * 6];
      cy += base[(triangle + k) * 6 + 1];
      cz += base[(triangle + k) * 6 + 2];
    }
    cx /= 3;
    cy /= 3;
    cz /= 3;

    const s1 = hash(cx, cy, cz);
    const s2 = hash(cy + 1.3, cz, cx);
    const s3 = hash(cz, cx + 2.7, cy);

    for (let k = 0; k < 3; k++) {
      const from = (triangle + k) * 6;
      const to = (triangle + k) * 14;
      out[to] = base[from];
      out[to + 1] = base[from + 1];
      out[to + 2] = base[from + 2];
      out[to + 3] = base[from + 3];
      out[to + 4] = base[from + 4];
      out[to + 5] = base[from + 5];
      out[to + 6] = cx;
      out[to + 7] = cy;
      out[to + 8] = cz;
      out[to + 9] = s1;
      out[to + 10] = s2;
      out[to + 11] = s3;
      out[to + 12] = SPRITE_CORNERS[k][0];
      out[to + 13] = SPRITE_CORNERS[k][1];
    }
  }

  return out;
}

// The dissolve is a pure function of `progress`: no simulation, no stored
// particle state. That is the whole trick behind reversing it on scroll up --
// running progress backwards reproduces every intermediate frame exactly,
// so the logo reassembles instead of having to be re-simulated.
const VERTEX_SHADER = [
  'attribute vec3 pos; attribute vec3 normal;',
  'attribute vec3 shardCenter; attribute vec3 seed; attribute vec2 corner;',
  'uniform vec3 spin; uniform float aspect; uniform float progress;',
  'varying vec3 nrm; varying vec3 point; varying float fade;',
  'varying float morph; varying vec2 cornerV;',
  'vec3 rotate(vec3 p){',
  '  float c=cos(spin.z),s=sin(spin.z); p.xy=mat2(c,s,-s,c)*p.xy;',
  '  c=cos(spin.x);s=sin(spin.x);p.yz=mat2(c,s,-s,c)*p.yz;',
  '  c=cos(spin.y);s=sin(spin.y);p.xz=mat2(c,-s,s,c)*p.xz;',
  '  return p;',
  '}',
  'void main(){',
  '  vec3 local=pos;',
  '  float m=0.0;',
  '  fade=1.0;',
  '  if(progress>0.0001){',
  // Shards leave in a sweep across the logo rather than all at once, with a
  // per-shard jitter so the leading edge is ragged instead of a clean line.
  '    float sweep=clamp((shardCenter.x+1.45)/2.9,0.0,1.0);',
  '    float delay=sweep*0.52+seed.x*0.26;',
  '    float raw=clamp((progress*1.45-delay)/0.42,0.0,1.0);',
  '    float t=raw*raw*(3.0-2.0*raw);',
  // Collapse and flight are deliberately NOT allowed to overlap.
  //
  // While 0 < m < 1 a shard is still partly its original triangle, and the
  // extruded side walls are long thin slivers. Stretching those slivers
  // between their old position and a drifting centre is exactly what drew the
  // needle streaks. So the collapse to a point finishes at t = 0.12, before
  // the drift has gone anywhere: everything that travels is already a spore.
  // Measured on `raw`, not the eased `t`: easing stretches the opening of
  // the curve, which would drag the one phase that must be brief.
  '    m=smoothstep(0.0,0.1,raw);',
  '    float fly=smoothstep(0.1,1.0,t);',
  '    vec3 dir=normalize(vec3(seed.x-0.5,0.32+seed.y*0.55,seed.z-0.5)+0.0001);',
  '    vec3 drift=dir*(fly*(0.85+seed.y*1.45));',
  '    drift.x+=sin(fly*5.2+seed.z*6.283)*0.13*fly;',
  '    drift.y+=fly*fly*0.28;',
  // Shrink onto the centre, THEN translate -- so the mix is a pure
  // shrink-to-a-point and never a stretch toward a moving target.
  '    local=mix(pos,shardCenter,m)+drift;',
  '    fade=1.0-smoothstep(0.55,1.0,t);',
  '  }',
  '  point=rotate(local); nrm=rotate(normal);',
  // Added AFTER the rotation, so the sprite is screen-aligned and every spore
  // faces the camera however the logo happens to be turned.
  '  float radius=0.021+seed.y*0.027;',
  '  point.xy+=corner*(radius*m);',
  '  morph=m; cornerV=corner;',
  '  float scale=2.65;',
  '  gl_Position=vec4(point.x*scale/aspect,point.y*scale,3.8-point.z,5.5-point.z);',
  '}',
].join('\n');

const FRAGMENT_SHADER = [
  'precision mediump float;',
  'varying vec3 nrm; varying vec3 point; varying float fade;',
  'varying float morph; varying vec2 cornerV;',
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
  '  float alpha=fade;',
  '  if(morph>0.001){',
  // cornerV spans the sprite triangle; anything outside its inscribed circle is
  // thrown away, which is what makes the spore round.
  '    float d=length(cornerV);',
  '    float circle=1.0-smoothstep(0.72,1.0,d);',
  // Reaches a full circular cut at morph=0.35, i.e. ahead of the collapse, so
  // the corners of a part-collapsed sliver are already being thrown away.
  '    float shape=mix(1.0,circle,smoothstep(0.0,0.35,morph));',
  '    if(shape<0.02) discard;',
  '    alpha*=shape;',
  // Dome shading so each spore reads as a little sphere, not a flat dot.
  '    float dome=sqrt(max(0.0,1.0-min(1.0,d*d)));',
  '    vec3 spore=vec3(.60,.63,.71)+vec3(.34)*dome;',
  '    col=mix(col,spore,morph);',
  '  }',
  '  if(alpha<=0.004) discard;',
  '  gl_FragColor=vec4(min(col,vec3(.98)),alpha);',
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

  const buffer = makeDissolveMesh();
  const glBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, glBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, buffer, gl.STATIC_DRAW);

  const STRIDE = 56;
  for (const [name, size, offset] of [
    ['pos', 3, 0],
    ['normal', 3, 12],
    ['shardCenter', 3, 24],
    ['seed', 3, 36],
    ['corner', 2, 48],
  ]) {
    const attribute = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, size, gl.FLOAT, false, STRIDE, offset);
  }

  const aspect = gl.getUniformLocation(program, 'aspect');
  const spin = gl.getUniformLocation(program, 'spin');
  const progressUniform = gl.getUniformLocation(program, 'progress');
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const vertexCount = buffer.length / 14;

  return {
    draw(x, y, z, progress = 0) {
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
      gl.uniform1f(progressUniform, progress);
      // Depth writes stay ON at every progress value. Switching them off the
      // instant progress left zero is what made the logo appear to change
      // material the moment you scrolled: with nothing written to the depth
      // buffer, triangles stop occluding each other and the far side of the
      // solid body paints straight over the near side in buffer order, which
      // reads as a different, glassier finish. The circular spore cut is a
      // discard rather than a blend, so spores still composite correctly.
      gl.depthMask(true);
      gl.drawArrays(gl.TRIANGLES, 0, vertexCount);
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

  let lastWidth, lastHeight, lastX, lastY, lastZ, lastProgress;

  return (angleX, angleY, angleZ, progress = 0) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.55);
    const width = Math.max(1, Math.round(stage.clientWidth * dpr));
    const height = Math.max(1, Math.round(stage.clientHeight * dpr));
    const changed = width !== lastWidth || height !== lastHeight;
    if (
      !changed &&
      Math.abs(angleX - lastX) + Math.abs(angleY - lastY) + Math.abs(angleZ - lastZ) < 0.003 &&
      Math.abs(progress - (lastProgress ?? 0)) < 0.002
    ) {
      return;
    }
    if (changed) {
      fallback.width = width;
      fallback.height = height;
    }
    [lastWidth, lastHeight, lastX, lastY, lastZ, lastProgress] = [
      width,
      height,
      angleX,
      angleY,
      angleZ,
      progress,
    ];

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
      const scale = (height * 1.37) / (5.5 - z);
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
    // Shard-by-shard compositing is far too slow in 2D, so the fallback reads
    // the same intent with a fade and a lift of the whole mark.
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - progress * 1.15);
    ctx.translate(0, -progress * height * 0.12);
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
    ctx.restore();
  };
}

export function HeroLogo3D() {
  const heroRef = useRef(null);
  const stageRef = useRef(null);
  const modelRef = useRef(null);
  const fallbackRef = useRef(null);
  const hintRef = useRef(null);

  useEffect(() => {
    const hero = heroRef.current;
    const stage = stageRef.current;
    const model = modelRef.current;
    const fallback = fallbackRef.current;
    const hint = hintRef.current;

    if (!hero || !stage || !model || !fallback || !hint) return;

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
    let dissolve = 0;
    let dissolveTarget = 0;
    let staticFallback = false;

    // Scroll position maps straight onto dissolve progress. Because the shader
    // derives everything from this one number, scrolling back up reassembles
    // the logo through the exact same frames in reverse.
    function dissolveFromScroll() {
      if (reduce.matches) return 0;
      const rect = hero.getBoundingClientRect();
      // How much scroll the dissolve is spread across. There is a ceiling on
      // this: the hero is one viewport tall and the logo sits centred in it,
      // so the mark has left the screen after roughly 0.75 of a hero height.
      // Stretching the span much further would simply move the end of the
      // animation off-screen rather than make it feel slower.
      const span = Math.max(1, rect.height * 1.22);
      return Math.max(0, Math.min(1, -rect.top / span));
    }

    function onScroll() {
      dissolveTarget = dissolveFromScroll();
      if (staticFallback) {
        // No shader to drive, so fade the flat mark instead.
        fallback.style.opacity = String(Math.max(0, 1 - dissolveTarget * 1.15));
        return;
      }
      schedule();
    }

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
      staticFallback = true;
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

      if (!visible) {
        lastTime = 0;
        return;
      }
      initializeModel();
      if (!render) return;

      if (!pointer && !reduce.matches) {
        const damping = Math.exp(-5 * dt);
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

      const idle = reduce.matches || pointer ? 0 : Math.sin(time / 2600) * 0.075;
      const goalX = 0.16 + dragY;
      const goalY = -0.37 + dragX + idle;
      const goalZ = -0.1;
      const ease = reduce.matches ? 1 : 1 - Math.exp(-5.5 * dt);

      liveX += (goalX - liveX) * ease;
      liveY += (goalY - liveY) * ease;
      liveZ += (goalZ - liveZ) * ease;

      // Eased rather than taken raw from scroll, so a flung scroll wheel still
      // disintegrates smoothly instead of snapping between states.
      const dissolveEase = reduce.matches ? 1 : 1 - Math.exp(-3.8 * dt);
      dissolve += (dissolveTarget - dissolve) * dissolveEase;
      if (Math.abs(dissolveTarget - dissolve) < 0.0015) dissolve = dissolveTarget;

      render(liveX, liveY, liveZ, dissolve);
      if (!reduce.matches || dissolve !== dissolveTarget) schedule();
    }

    function onContextLost() {
      if (disposed) return;
      installCanvasRenderer();
    }

    function onPointerDown(event) {
      if (!render || !event.isPrimary || event.button !== 0) return;
      // Once it has started coming apart there is nothing coherent to grab.
      if (dissolve > 0.12) return;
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

    reduce.addEventListener('change', schedule);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    stage.addEventListener('pointerdown', onPointerDown);
    stage.addEventListener('pointermove', onPointerMove);
    stage.addEventListener('pointercancel', onPointerCancel);
    stage.addEventListener('lostpointercapture', onLostPointerCapture);
    stage.addEventListener('dblclick', onDoubleClick);
    stage.addEventListener('keydown', onKeyDown);
    model.addEventListener('webglcontextlost', onContextLost);

    dissolveTarget = dissolveFromScroll();
    dissolve = dissolveTarget;
    schedule();

    return () => {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      reduce.removeEventListener('change', schedule);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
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
    <div className="hero" ref={heroRef}>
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
            <FxButton
              className="invert"
              href="/services"
              lead="Explore"
              tail=" services"
              icon="search"
              iconSide="after"
              label="Explore services"
            />
            <FxButton
              className="secondary"
              href="/contact"
              lead="Start"
              tail=" a project"
              icon="plus"
              iconSide="before"
              label="Start a project"
            />
          </div>
        </div>
        <figure
          className="figure"
          ref={stageRef}
          tabIndex={0}
          aria-label="Interactive 3D Solosis logo. Drag or use the arrow keys to rotate. Double-click or press R to reset."
          aria-describedby="model-hint"
        >
          <canvas id="model" ref={modelRef} aria-hidden="true" />
          <canvas id="model-fallback" ref={fallbackRef} aria-hidden="true" />
          <figcaption className="model-hint" id="model-hint" ref={hintRef}>
            Drag to rotate
          </figcaption>
        </figure>
      </div>
    </div>
  );
}
