// Shared 2D->3D geometry. The hero logo and the service-card models both turn
// a flat outline into a bevelled solid, so the machinery lives here once.

export function orientation(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

// Ear clipping. Expects a simple polygon wound counter-clockwise.
export function triangles(points) {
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

export const smooth = (points) =>
  points.map(([x, y], i) => {
    const p = points[(i + points.length - 1) % points.length];
    const q = points[(i + 1) % points.length];
    return [(p[0] + 4 * x + q[0]) / 6, (p[1] + 4 * y + q[1]) / 6];
  });

/**
 * Extrudes a counter-clockwise outline into a solid.
 *
 * `rings` are cross-section stops as [inset, z, sideWeight, zWeight]: inset
 * pulls the outline inwards along its own normal to form a bevel, and the two
 * weights blend the surface normal between sideways and facing the viewer.
 */
export function extrude(outline, rings, offset = [0, 0, 0]) {
  const mesh = [];
  const points = outline;

  const normals = points.map((_, i) => {
    const before = points[(i - 1 + points.length) % points.length];
    const after = points[(i + 1) % points.length];
    const dx = after[0] - before[0];
    const dy = after[1] - before[1];
    const length = Math.hypot(dx, dy) || 1;
    return [dy / length, -dx / length];
  });

  const coords = rings.map(([inset, z, nSide, nZ]) =>
    points.map(([x, y], i) => {
      const [nx, ny] = normals[i];
      return [
        x - inset * nx + offset[0],
        y - inset * ny + offset[1],
        z + offset[2],
        nx * nSide,
        ny * nSide,
        nZ,
      ];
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

  for (const cap of [coords[0], coords.at(-1)]) {
    const face = cap.map((point) => point.slice(0, 2));
    for (const index of triangles(face)) mesh.push(...cap[index]);
  }

  return mesh;
}

/** Counter-clockwise rounded rectangle centred on the origin. */
export function roundedRect(width, height, radius, perCorner = 5) {
  const w = width / 2;
  const h = height / 2;
  const r = Math.min(radius, w, h);
  const corners = [
    [w - r, h - r, 0],
    [-w + r, h - r, Math.PI / 2],
    [-w + r, -h + r, Math.PI],
    [w - r, -h + r, (3 * Math.PI) / 2],
  ];

  const points = [];
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= perCorner; i++) {
      const angle = start + (i / perCorner) * (Math.PI / 2);
      points.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
    }
  }
  return points;
}

/** Counter-clockwise gear outline with squared-off teeth. */
export function gearOutline(radius, teeth, toothDepth) {
  const points = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    // Four points per tooth: root, up, across, back down.
    const spans = [
      [a + step * 0.06, radius - toothDepth],
      [a + step * 0.2, radius],
      [a + step * 0.5, radius],
      [a + step * 0.64, radius - toothDepth],
    ];
    for (const [angle, r] of spans) {
      points.push([Math.cos(angle) * r, Math.sin(angle) * r]);
    }
  }
  return points;
}
