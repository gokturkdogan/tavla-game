import {
  BoxGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, Shape, TorusGeometry,
  type BufferGeometry, type Material,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Pool } from '@/daily'
import { drawnTexture } from './drawn'
import { hash } from './noise'
import { Kit, mix, type Finish, type TreatParts } from './treat-kit'

// Günlük hediyenin sandığı: kalaslı gövde, kemerli kapak, pirinç kuşak ve kilit. Yüzü +z yönündedir, ortası sıfırdır.

export const CHEST = { width: 2.5, depth: 1.6, height: 1.05, lift: 0.09 } as const
const { width: W, depth: D, height: H, lift: LIFT } = CHEST
/** Kapağın kemeri: yarıçap ve basıklık. */
const [ARC, FLAT] = [D / 2 - 0.05, 0.84]
/** Gövdeyi ve kapağı saran iki kuşağın yeri. */
const STRAP = 0.7

type Look = { readonly wood: string; readonly dark: string; readonly trim: string; readonly velvet: string; readonly gem: string }
/** Sandık içindekini belli eder: altın günü ceviz, süs günü mor, takım günü kızıl, büyük hediye gece mavisi. */
const looks: Readonly<Record<Pool | 'altin', Look>> = {
  altin: { wood: '#a5683c', dark: '#6a3f22', trim: '#e6b450', velvet: '#8c1f30', gem: '#e23b3b' },
  sus: { wood: '#8a4bb0', dark: '#54297a', trim: '#f2c65c', velvet: '#6e1f63', gem: '#ff7ac8' },
  takim: { wood: '#b52f38', dark: '#741a26', trim: '#f2c65c', velvet: '#7a3b12', gem: '#45d2ff' },
  buyuk: { wood: '#3a45a8', dark: '#1f2768', trim: '#ffd05a', velvet: '#9b1c42', gem: '#ff4d6a' },
}

const box = (x: number, y: number, z: number, radius = 0.03) => new RoundedBoxGeometry(x, y, z, 2, Math.min(radius, x / 2.1, y / 2.1, z / 2.1))
const sides = [-1, 1] as const
const plank = ({ wood, dark }: Look, index: number) => mix(wood, dark, 0.55 * hash(index, 5, 41))

function body(look: Look): TreatParts {
  const kit = new Kit()
  const row = (H - 0.06) / 3
  for (let i = 0; i < 3; i++) {
    const y = LIFT + 0.03 + (i + 0.5) * row
    for (const side of sides) {
      const [face, end] = [plank(look, i * 4 + side), plank(look, i * 4 + side + 40)]
      kit.add('parlak', box(W - 0.06, row - 0.012, 0.1), () => face, { at: [0, y, side * (D / 2 - 0.05)] })
      kit.add('parlak', box(D - 0.06, row - 0.012, 0.1), () => end, { at: [side * (W / 2 - 0.05), y, 0], turn: [0, Math.PI / 2, 0] })
    }
  }
  kit.add('parlak', box(W - 0.1, 0.08, D - 0.1), look.dark, { at: [0, LIFT + 0.04, 0] })

  // Kadife iç yüz. Altınlar bu tabanın üstünde durur.
  const [w, d, floor] = [W - 0.2, D - 0.2, LIFT + 0.42]
  kit.add('mat', new PlaneGeometry(w, d).rotateX(-Math.PI / 2), look.velvet, { at: [0, floor, 0] })
  for (const side of sides) {
    kit.add('mat', new PlaneGeometry(w, H - 0.4), look.velvet, { at: [0, LIFT + 0.4 + (H - 0.4) / 2, side * d / 2] })
    kit.add('mat', new PlaneGeometry(d, H - 0.4), look.velvet, { at: [side * w / 2, LIFT + 0.4 + (H - 0.4) / 2, 0], turn: [0, Math.PI / 2, 0] })
  }

  for (const y of [LIFT + 0.07, LIFT + H - 0.05]) {
    for (const side of sides) {
      kit.add('metal', box(W + 0.06, 0.12, 0.13), look.trim, { at: [0, y, side * (D / 2 - 0.035)] })
      kit.add('metal', box(0.13, 0.12, D + 0.06), look.trim, { at: [side * (W / 2 - 0.035), y, 0] })
    }
  }
  for (const x of sides) for (const z of sides) {
    kit.add('metal', box(0.2, H, 0.2, 0.05), look.trim, { at: [x * (W / 2 - 0.05), LIFT + H / 2, z * (D / 2 - 0.05)] })
    kit.ball('metal', 0.12, look.trim, { at: [x * (W / 2 - 0.1), 0.09, z * (D / 2 - 0.1)], size: [1, 0.8, 1] }, 16)
  }
  for (const x of sides) {
    for (const z of sides) kit.add('metal', box(0.2, H - 0.1, 0.05), look.trim, { at: [x * STRAP, LIFT + H / 2, z * (D / 2 + 0.012)] })
    for (const y of [0.3, 0.53, 0.76]) kit.ball('metal', 0.042, '#fff0c0', { at: [x * STRAP, LIFT + y, D / 2 + 0.036], size: [1, 1, 0.6] })
    // Yan kulplar.
    kit.add('metal', new TorusGeometry(0.21, 0.04, 10, 24, Math.PI), look.trim, { at: [x * (W / 2 + 0.03), LIFT + 0.62, 0], turn: [Math.PI, Math.PI / 2, 0.35 * x] })
    for (const z of sides) kit.ball('metal', 0.065, '#fff0c0', { at: [x * (W / 2 + 0.02), LIFT + 0.62, z * 0.21] })
  }
  // Kilit aynası ve anahtar deliği.
  kit.add('metal', box(0.46, 0.46, 0.09, 0.06), look.trim, { at: [0, LIFT + H - 0.3, D / 2 + 0.035] })
  kit.add('mat', new CylinderGeometry(0.052, 0.052, 0.02, 20).rotateX(Math.PI / 2), '#160d08', { at: [0, LIFT + H - 0.37, D / 2 + 0.082] })
  kit.add('mat', new BoxGeometry(0.036, 0.12, 0.02), '#160d08', { at: [0, LIFT + H - 0.44, D / 2 + 0.082] })
  return kit.build()
}

/** Yarım elips yay, uçları düz kapanır. `inner` sıfırsa dolu kapaktır. */
function arch(outer: number, inner: number, depth: number, bevel = 0): BufferGeometry {
  const shape = new Shape().absellipse(0, 0, outer, outer * FLAT, 0, Math.PI, false, 0)
  if (inner > 0) shape.lineTo(-inner, 0).absellipse(0, 0, inner, inner * FLAT, Math.PI, 0, true, 0)
  shape.closePath()
  return new ExtrudeGeometry(shape, { depth, curveSegments: 28, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 })
    .translate(0, 0, -depth / 2).rotateY(Math.PI / 2)
}

/** Başlangıcı menteşededir, sandığın içi +z yönündedir. */
function lid(look: Look): TreatParts {
  const kit = new Kit()
  const staves = 7
  for (let i = 0; i < staves; i++) {
    const angle = (i + 0.5) / staves * Math.PI
    const [y, z] = [ARC * FLAT * Math.sin(angle), ARC * Math.cos(angle)]
    const paint = plank(look, 80 + i)
    kit.add('parlak', box(W - 0.06, 0.352, 0.1), () => paint, { at: [0, y, D / 2 + z], turn: [-Math.atan2(Math.sin(angle), FLAT * Math.cos(angle)), 0, 0] })
  }
  for (const side of sides) {
    kit.add('parlak', arch(ARC, 0, 0.08), look.dark, { at: [side * (W / 2 - 0.1), 0, D / 2] })
    kit.add('metal', arch(ARC + 0.09, ARC - 0.03, 0.14, 0.02), look.trim, { at: [side * (W / 2 - 0.05), 0, D / 2] })
    kit.add('metal', arch(ARC + 0.075, ARC - 0.03, 0.17, 0.015), look.trim, { at: [side * STRAP, 0, D / 2] })
    for (const angle of [0.32, 0.62, 0.92]) {
      kit.ball('metal', 0.042, '#fff0c0', { at: [side * STRAP, (ARC + 0.095) * FLAT * Math.sin(angle * Math.PI / 2), D / 2 + (ARC + 0.095) * Math.cos(angle * Math.PI / 2)] })
    }
    kit.add('metal', box(0.13, 0.1, D + 0.04), look.trim, { at: [side * (W / 2 - 0.035), 0.04, D / 2] })
  }
  for (const z of [0.03, D - 0.03]) kit.add('metal', box(W + 0.05, 0.1, 0.13), look.trim, { at: [0, 0.04, z] })
  kit.add('mat', new CylinderGeometry(ARC - 0.06, ARC - 0.06, W - 0.2, 24, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, FLAT, 1), look.velvet, { at: [0, 0, D / 2] })
  // Kilidin üstüne inen dil ve taşı.
  kit.add('metal', box(0.3, 0.38, 0.08, 0.05), look.trim, { at: [0, -0.03, D + 0.075] })
  kit.ball('cam', 0.085, look.gem, { at: [0, 0.02, D + 0.115], size: [1, 1, 0.7] }, 20)
  return kit.build()
}

/** Yatay damar. Kalasın kendi rengiyle çarpılır. */
const grain = (anisotropy: number) => drawnTexture(256, anisotropy, (pen, { base, line }) => {
  pen.fillStyle = base
  pen.fillRect(-1, -1, 2, 2)
  pen.strokeStyle = line
  for (let i = 0; i < 70; i++) {
    const y = -1 + 2 * hash(i, 1, 9)
    const bend = 0.05 * (hash(i, 2, 9) - 0.5)
    pen.globalAlpha = 0.1 + 0.3 * hash(i, 3, 9)
    pen.lineWidth = 0.004 + 0.014 * hash(i, 4, 9)
    pen.beginPath()
    pen.moveTo(-1, y)
    pen.bezierCurveTo(-0.4, y + bend, 0.4, y - bend, 1, y)
    pen.stroke()
  }
  pen.globalAlpha = 1
}, { base: '#ffffff', line: '#4a2c18' })

export type Chest = { readonly group: Group; readonly lid: Group; readonly owned: readonly { dispose: () => void }[] }

export function buildChest(kind: Pool | 'altin', anisotropy: number): Chest {
  const look = looks[kind]
  const map = grain(anisotropy)
  const materials: Record<Finish, Material> = {
    parlak: new MeshPhysicalMaterial({ vertexColors: true, map, roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.3 }),
    mat: new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: DoubleSide }),
    metal: new MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.27, envMapIntensity: 1.9 }),
    // Kilidin taşı.
    cam: new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.06, clearcoat: 1, emissive: look.gem, emissiveIntensity: 0.35 }),
  }
  const owned: { dispose: () => void }[] = [map, ...Object.values(materials)]
  const assemble = (parts: TreatParts) => {
    const group = new Group()
    for (const [finish, geometry] of Object.entries(parts) as [Finish, BufferGeometry][]) {
      const mesh = new Mesh(geometry, materials[finish])
      mesh.castShadow = mesh.receiveShadow = true
      owned.push(geometry)
      group.add(mesh)
    }
    return group
  }
  const cover = assemble(lid(look))
  cover.position.set(0, LIFT + H, -D / 2)
  const group = assemble(body(look))
  group.add(cover)
  return { group, lid: cover, owned }
}
