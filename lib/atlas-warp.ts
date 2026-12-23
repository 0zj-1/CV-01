// A moving grid recedes at the centre and curves towards the viewer along
// the axis of travel. Project each card on the tangent at its own centre.
export function cardProjection(x: number, y: number, halfWidth: number, halfHeight: number, horizontal: number, vertical: number) {
  const u = Math.max(-1.25, Math.min(1.25, x / halfWidth));
  const v = Math.max(-1.25, Math.min(1.25, y / halfHeight));
  const scale = 1 - .2 * (horizontal + vertical) + .16 * (horizontal * u * u + vertical * v * v);
  // The perspective divide varies across the card, making its outer edge
  // wider. Limit the gradient on very wide and very tall screens.
  const gx = .32 * horizontal * u / Math.max(halfWidth, halfHeight * .72);
  const gy = .32 * vertical * v / Math.max(halfHeight, halfWidth * .58);
  return `translate(-50%,-50%) translate3d(${x * (scale - 1)}px,${y * (scale - 1)}px,0) matrix3d(${scale + x * gx},${y * gx},0,${-gx},${x * gy},${scale + y * gy},0,${-gy},0,0,1,0,0,0,0,1)`;
}
