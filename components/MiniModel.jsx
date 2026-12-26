'use client';

import { useEffect, useRef } from 'react';
import { extrude, gearOutline, roundedRect } from '@/lib/geometry';

// Shallow bevelled profile, shared by every card shape.
const RINGS = [
  [0.035, -0.1, 0, -1],
  [0, -0.068, 1, 0],
  [0, 0.068, 1, 0],
  [0.035, 0.1, 0, 1],
];

// Each shape is built from the same extrude() the hero logo uses, so the cards
// match the logo's material without pulling in a 3D engine.
const SHAPES = {
  // Web experiences: stacked browser panes.
  panes: () => [
    ...extrude(roundedRect(1.5, 1.0, 0.13), RINGS, [0.16, -0.2, -0.26]),
    ...extrude(roundedRect(1.5, 1.0, 0.13), RINGS, [0, 0, 0]),
    ...extrude(roundedRect(1.5, 1.0, 0.13), RINGS, [-0.16, 0.2, 0.26]),
  ],
  // Apps and platforms: a device slab with two cards breaking away.
  slab: () => [
    ...extrude(roundedRect(0.82, 1.6, 0.16), RINGS, [-0.26, 0, 0]),
    ...extrude(roundedRect(0.72, 0.34, 0.09), RINGS, [0.52, 0.42, 0.22]),
    ...extrude(roundedRect(0.72, 0.34, 0.09), RINGS, [0.46, -0.1, 0.1]),
  ],
  // Tools and integrations: two meshing gears.
  gears: () => [
    ...extrude(gearOutline(0.62, 12, 0.15), RINGS, [-0.34, 0.1, 0]),
    ...extrude(gearOutline(0.44, 9, 0.13), RINGS, [0.52, -0.3, -0.08]),
  ],
};

const VERTEX_SHADER = [
  'attribute vec3 pos; attribute vec3 normal;',
  'uniform vec2 spin; uniform float aspect;',
  'varying vec3 nrm; varying vec3 point;',
  'void main(){',
  '  vec3 p=pos; vec3 n=normal;',
  '  float c=cos(spin.x),s=sin(spin.x);',
  '  p.xz=mat2(c,-s,s,c)*p.xz; n.xz=mat2(c,-s,s,c)*n.xz;',
  '  c=cos(spin.y);s=sin(spin.y);',
  '  p.yz=mat2(c,s,-s,c)*p.yz; n.yz=mat2(c,s,-s,c)*n.yz;',
  '  point=p; nrm=n;',
  '  float scale=1.55;',
  '  gl_Position=vec4(p.x*scale/aspect,p.y*scale,3.8-p.z,5.5-p.z);',
  '}',
].join('\n');

// Darker than the hero's bright chrome: these sit on a white card, where the
// logo's near-white metal would all but disappear.
const FRAGMENT_SHADER = [
  'precision mediump float;',
  'varying vec3 nrm; varying vec3 point;',
  'void main(){',
  '  vec3 N=normalize(nrm); vec3 V=normalize(vec3(0.,0.,5.5)-point); vec3 R=reflect(-V,N);',
  '  float band=R.y+.3*R.x;',
  '  float key=exp(-pow((band-.45)/.4,2.));',
  '  float rim=pow(max(0.,1.-dot(N,V)),2.2);',
  '  float side=max(dot(N,normalize(vec3(-.6,.7,.6))),0.);',
  '  float spec=pow(max(0.,dot(R,normalize(vec3(-.35,.62,.7)))),26.);',
  '  vec3 base=vec3(.1,.11,.13)+vec3(.3,.31,.34)*key;',
  '  vec3 col=base+vec3(.17)*side+vec3(.05,.06,.09)*rim+vec3(.3)*spec;',
  '  gl_FragColor=vec4(min(col,vec3(.95)),1.);',
  '}',
].join('\n');

export function MiniModel({ shape = 'panes', className = '' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const build = SHAPES[shape];
    if (!build) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let gl;
    let program;
    let glBuffer;
    let frame = 0;
    let started = false;
    let visible = false;
    let disposed = false;
    let spinX = -0.5;
    let spinY = 0.32;
    let hovering = false;
    let vertexCount = 0;
    let uSpin;
    let uAspect;

    function setup() {
      gl = canvas.getContext('webgl', { alpha: true, antialias: true });
      if (!gl) throw new Error('WebGL unavailable');

      program = gl.createProgram();
      for (const [type, source] of [
        [gl.VERTEX_SHADER, VERTEX_SHADER],
        [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
      ]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(shader));
        }
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program));
      }
      gl.useProgram(program);

      const data = new Float32Array(build());
      vertexCount = data.length / 6;
      glBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, glBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

      for (const [name, offset] of [
        ['pos', 0],
        ['normal', 12],
      ]) {
        const attribute = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(attribute);
        gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, 24, offset);
      }

      uSpin = gl.getUniformLocation(program, 'spin');
      uAspect = gl.getUniformLocation(program, 'aspect');
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      canvas.dataset.ready = 'true';
    }

    let lastTime = 0;

    function draw(time) {
      frame = 0;
      if (disposed || !visible) {
        lastTime = 0;
        return;
      }

      const dt = lastTime ? Math.min(0.05, (time - lastTime) / 1000) : 1 / 60;
      lastTime = time;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      if (!reduce.matches) {
        spinX += dt * (hovering ? 0.3 : 0.08);
        spinY = 0.32 + Math.sin(time / 5800) * 0.1;
      }

      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(uAspect, width / height);
      gl.uniform2f(uSpin, spinX, spinY);
      gl.drawArrays(gl.TRIANGLES, 0, vertexCount);

      if (!reduce.matches) schedule();
    }

    function schedule() {
      if (!disposed && !frame) frame = requestAnimationFrame(draw);
    }

    // Built and driven only once the card is genuinely on screen -- not
    // merely approaching it -- so nothing spins through a section the reader
    // has not scrolled to, and three idle WebGL contexts are never created.
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !started) {
          started = true;
          try {
            setup();
          } catch (error) {
            console.info('Solosis card model unavailable:', error.message);
            canvas.hidden = true;
            observer.disconnect();
            return;
          }
        }
        if (visible) {
          lastTime = 0;
          schedule();
        }
      },
      { threshold: 0.3 },
    );
    observer.observe(canvas);

    const onEnter = () => {
      hovering = true;
      schedule();
    };
    const onLeave = () => {
      hovering = false;
    };
    const card = canvas.closest('.service-card, .detail-row') || canvas;
    card.addEventListener('pointerenter', onEnter);
    card.addEventListener('pointerleave', onLeave);

    return () => {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      card.removeEventListener('pointerenter', onEnter);
      card.removeEventListener('pointerleave', onLeave);
      if (gl) {
        gl.deleteBuffer(glBuffer);
        gl.deleteProgram(program);
        // Releases the context rather than waiting for GC, which keeps the
        // browser's small context budget free for the hero.
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    };
  }, [shape]);

  return <canvas className={`mini-model ${className}`.trim()} ref={canvasRef} aria-hidden="true" />;
}
