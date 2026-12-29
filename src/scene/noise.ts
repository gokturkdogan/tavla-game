// Tekrarlanabilir ve kenarları birbirine oturan gürültü. Rastgele sayı üreteci kullanmaz.

export function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1103515245)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** `px` ve `py` aralığında tekrar eden 0–1 değer gürültüsü. */
export function tileNoise(x: number, y: number, px: number, py: number, seed = 0): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const at = (dx: number, dy: number) => hash((((x0 + dx) % px) + px) % px, (((y0 + dy) % py) + py) % py, seed)
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * sx
  const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * sx
  return top + (bottom - top) * sy
}

/** `u`, `v` 0–1 aralığında verilir, sonuç her iki yönde döşenebilir. */
export function tileFbm(u: number, v: number, px: number, py: number, octaves: number, seed = 0): number {
  let sum = 0
  let weight = 0.5
  let total = 0
  for (let i = 0; i < octaves; i++) {
    const scale = 2 ** i
    sum += weight * tileNoise(u * px * scale, v * py * scale, px * scale, py * scale, seed + i)
    total += weight
    weight /= 2
  }
  return sum / total
}
