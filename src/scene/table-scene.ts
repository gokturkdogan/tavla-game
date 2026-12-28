import {
  AmbientLight, CylinderGeometry, DirectionalLight, DynamicDrawUsage, InstancedMesh, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, Sprite, SpriteMaterial, SRGBColorSpace,
  WebGLRenderer, type BufferGeometry, type Material,
} from 'three'
import { brand } from '@/brand'
import { colors, opponent, type Board, type Color as Side } from '@/game'
import { frameCamera, toPixels, type Frame, type View } from './camera'
import { checkerGeometry, checkerMatrix, contactMatrix } from './checkers'
import { studioEnvironment } from './environment'
import { outer, placeCheckers, TABLE, type Badge } from './layout'
import { buildTable } from './table'
import { badgeTexture, feltTextures, pearlTexture, shadowTexture, woodTextures } from './textures'

export type SceneStats = { calls: number; triangles: number; geometries: number; textures: number; frames: number }
export type TableScene = {
  setBoard: (board: Board, viewer: Side) => void
  setFrame: (frame: Frame, view: View) => void
  /** Son çizimin maliyeti. `frames` boşta artmamalıdır. */
  stats: () => SceneStats
  dispose: () => void
}

const CHECKERS = 15
/** Rozetin okunur kaldığı en küçük CSS piksel boyu ve sahnedeki en küçük boyu. */
const BADGE = { pixels: 19, units: 0.78 }

/**
 * Masayı verilen canvas'a kurar. Çizim yalnız bir şey değişince yapılır, React durumuna dokunmaz.
 * WebGL 2 yoksa null döner.
 */
export function createTableScene(canvas: HTMLCanvasElement): TableScene | null {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' })
  if (!context) return null

  const renderer = new WebGLRenderer({ canvas, context })
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.info.autoReset = false

  const scene = new Scene()
  const camera = new PerspectiveCamera()
  const environment = studioEnvironment(renderer)
  scene.environment = environment.texture
  scene.environmentIntensity = 0.85

  const owned: { dispose: () => void }[] = [environment]
  const own = <T extends { dispose: () => void }>(resource: T): T => {
    owned.push(resource)
    return resource
  }
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())

  const wood = woodTextures(anisotropy)
  const cloth = feltTextures(anisotropy)
  const grain = { normalMap: wood.normal, roughnessMap: wood.roughness }
  const contact = shadowTexture(0)
  const ground = shadowTexture(0.72)
  for (const map of [...Object.values(wood), ...Object.values(cloth), contact, ground]) own(map)
  const pearl = own(pearlTexture(anisotropy))

  const add = (geometry: BufferGeometry, material: Material, shadows: { cast?: boolean; receive?: boolean } = {}) => {
    const mesh = new Mesh(own(geometry), own(material))
    mesh.castShadow = shadows.cast ?? false
    mesh.receiveShadow = shadows.receive ?? true
    scene.add(mesh)
    return mesh
  }

  const table = buildTable()
  add(table.walnut, new MeshStandardMaterial({ map: wood.walnut, ...grain }), { cast: true })
  add(table.felt, new MeshStandardMaterial({ color: '#215761', map: cloth.color, normalMap: cloth.normal, roughness: 1, envMapIntensity: 0.7, vertexColors: true }))
  add(table.red, new MeshStandardMaterial({ color: '#ab5238', map: wood.veneer, ...grain, roughness: 1.4 }))
  add(table.light, new MeshStandardMaterial({ color: '#cfb583', map: wood.veneer, ...grain, roughness: 1.4 }))
  const brass = own(new MeshStandardMaterial({ color: brand.colors.pirinc, metalness: 1, roughness: 0.34 }))
  add(table.brass, brass)
  add(table.dark, new MeshStandardMaterial({ color: '#4b3315', metalness: 1, roughness: 0.5 }))
  add(table.arrow, new MeshStandardMaterial({ color: brand.colors.pirinc, roughness: 0.75, transparent: true, opacity: 0.75, depthWrite: false }))

  // Masanın altındaki yüzey görünmez, yalnız gölge taşır. Zemin rengi sayfadan gelir.
  const floor = own(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2))
  const cast = add(floor, new ShadowMaterial({ opacity: 0.32 }))
  cast.scale.set(60, 1, 60)
  cast.position.y = TABLE.bottom - 0.01
  const ambientShade = add(floor, new MeshBasicMaterial({ color: '#01090a', map: ground, transparent: true, opacity: 0.55, depthWrite: false }), { receive: false })
  ambientShade.scale.set((outer.right - outer.left) * 1.3, 1, outer.depth * 2 * 1.3)
  ambientShade.position.set((outer.left + outer.right) / 2, TABLE.bottom - 0.005, 0.15)

  const checkers = {
    A: { palette: { body: '#f6ecd8', ring: '#a98d58', edge: '#f6ecd8' }, material: { map: pearl, roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.22, iridescence: 0.35, iridescenceIOR: 1.5 } },
    B: { palette: { body: '#171413', ring: '#8d7142', edge: '#b3925a' }, material: { roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.18 } },
  }
  const checkerMesh = (side: Side) => {
    const { palette, material } = checkers[side]
    const mesh = own(new InstancedMesh(own(checkerGeometry(palette)), own(new MeshPhysicalMaterial({ ...material, vertexColors: true })), CHECKERS))
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    scene.add(mesh)
    return mesh
  }
  const meshes = { A: checkerMesh('A'), B: checkerMesh('B') }
  // Cebin dibindeki küçük kakma, hangi rengin oraya toplandığını boşken de gösterir.
  const inlayDisc = own(new CylinderGeometry(0.34, 0.34, 0.03, 48))
  const markerMaterial = (side: Side) =>
    own(new MeshStandardMaterial({ color: checkers[side].palette.body, roughness: 0.35 }))
  const markerMaterials = { A: markerMaterial('A'), B: markerMaterial('B') }
  const markerRim = own(new MeshStandardMaterial({ color: '#e2c48c', roughness: 0.6 }))
  const markers = ([1, -1] as const).map(side => {
    const rim = add(inlayDisc, markerRim, { receive: true })
    const disc = add(inlayDisc, markerMaterials.A, { receive: true })
    rim.position.set((TABLE.trayStart + TABLE.trayEnd) / 2, 0, side * 0.7)
    rim.scale.set(1.24, 0.8, 1.24)
    disc.position.copy(rim.position)
    return { side, disc }
  })
  const contacts = own(new InstancedMesh(floor, own(new MeshBasicMaterial({
    color: '#020807', map: contact, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  })), CHECKERS * 2))
  contacts.instanceMatrix.setUsage(DynamicDrawUsage)
  contacts.frustumCulled = false
  scene.add(contacts)

  const key = new DirectionalLight('#fff0da', 3)
  key.position.set(-8, 15, -7)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -11, right: 11, top: 10, bottom: -10, near: 4, far: 34 })
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.radius = 3.5
  key.shadow.bias = -0.0004
  key.shadow.normalBias = 0.018
  scene.add(key, key.target, new AmbientLight('#cfe0e0', 0.35))

  const badgeMaterials = new Map<number, SpriteMaterial>()
  const badges: { sprite: Sprite; badge: Badge }[] = []
  let frame: Frame | null = null
  let request = 0
  let frames = 0

  const render = () => {
    request = 0
    if (!frame) return
    renderer.info.reset()
    renderer.render(scene, camera)
    frames++
  }
  const invalidate = () => {
    if (request === 0) request = requestAnimationFrame(render)
  }

  function sizeBadges() {
    if (!frame) return
    for (const { sprite, badge: { x, y, z } } of badges) {
      const pixels = toPixels(camera, frame, x + 1, y, z).x - toPixels(camera, frame, x, y, z).x
      sprite.scale.setScalar(Math.max(BADGE.units, BADGE.pixels / Math.max(1, pixels)))
    }
  }

  function badgeMaterial(count: number): SpriteMaterial {
    const known = badgeMaterials.get(count)
    if (known) return known
    const map = own(badgeTexture(count, { back: brand.colors.petrol, line: brand.colors.pirinc, text: brand.colors.sedef }))
    // Rozet arayüz bilgisidir, önündeki pul onu örtmez.
    const material = own(new SpriteMaterial({ map, depthTest: false, depthWrite: false, toneMapped: false }))
    badgeMaterials.set(count, material)
    return material
  }

  return {
    setBoard(board, viewer) {
      const placed = placeCheckers(board, viewer)
      for (const side of colors) {
        placed.checkers[side].forEach((placement, i) => meshes[side].setMatrixAt(i, checkerMatrix(placement, i, side)))
        meshes[side].instanceMatrix.needsUpdate = true
      }
      const grounded = [...placed.checkers.A, ...placed.checkers.B].filter(({ y }) => y <= TABLE.inlay || (y >= TABLE.rimTop && y < TABLE.rimTop + 0.1))
      grounded.forEach((placement, i) => contacts.setMatrixAt(i, contactMatrix(placement)))
      contacts.count = grounded.length
      contacts.instanceMatrix.needsUpdate = true

      for (const { side, disc } of markers) disc.material = markerMaterials[side === 1 ? viewer : opponent(viewer)]

      for (const { sprite } of badges.splice(0)) scene.remove(sprite)
      for (const badge of placed.badges) {
        const sprite = new Sprite(badgeMaterial(badge.count))
        sprite.position.set(badge.x, badge.y + 0.05, badge.z)
        sprite.renderOrder = 10
        scene.add(sprite)
        badges.push({ sprite, badge })
      }
      sizeBadges()
      renderer.shadowMap.needsUpdate = true
      invalidate()
    },

    setFrame(next, view) {
      if (next.width < 1 || next.height < 1) return
      frame = next
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
      renderer.setSize(next.width, next.height, false)
      frameCamera(camera, next, view)
      sizeBadges()
      // Boyut değişince tuval silinir, boş kare görünmesin diye hemen çizilir.
      cancelAnimationFrame(request)
      render()
    },

    stats: () => ({
      calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, frames,
    }),

    dispose() {
      cancelAnimationFrame(request)
      frame = null
      key.shadow.dispose()
      for (const resource of new Set(owned)) resource.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
