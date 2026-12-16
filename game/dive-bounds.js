// All positions are in world metres. The box is only for indexing and map
// projection. The diver, wildlife and chart all use the same circular limit.
export const DIVE_CIRCLE = Object.freeze({x: 0, z: -40, radius: 650});
const {x: cx, z: cz, radius} = DIVE_CIRCLE;
export const DIVE_BOUNDS = Object.freeze({
  minX: cx - radius, maxX: cx + radius,
  minZ: cz - radius, maxZ: cz + radius
});

// A positive margin keeps the site, animal or camera that far inside the rim.
export function inDiveBounds(x, z, margin = 0) {
  const dx = x - cx, dz = z - cz, r = radius - margin;
  return r >= 0 && dx * dx + dz * dz <= r * r * (1 + 4 * Number.EPSILON);
}
