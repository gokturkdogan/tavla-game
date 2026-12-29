import {
  AdditiveBlending, AmbientLight, CylinderGeometry, DirectionalLight, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  NeutralToneMapping, type Object3D, PCFShadowMap, PerspectiveCamera, Plane, PlaneGeometry, Raycaster, Scene, ShadowMaterial, Sprite, SpriteMaterial, SRGBColorSpace,
  Vector2, Vector3, WebGLRenderer, type BufferGeometry, type Material,
} from 'three'
import { brand } from '@/brand'
import { opponent, type Board, type Color as Side } from '@/game'
import { boardLook, SHINE } from './board-look'
import { frameCamera, glideCamera, toPixels, type Frame, type PictureBox, type View } from './camera'
import { CheckerLayer } from './checker-layer'
import { checkerLook } from './checker-look'
import { checkerSets } from './checker-sets'
import { CheckerTrailLayer } from './checker-trails'
import type { Contact } from './contact'
import { DiceLayer, type Roll } from './dice'
import { diceSets } from './dice-sets'
import { dieLook } from './die-look'
import { studioEnvironment } from './environment'
import { CHECKER, landing, outer, placeCheckers, spotCenter, TABLE, type Badge, type Spot } from './layout'
import { MarkLayer, noMarks, type Marks } from './marks'
import { boardsBetween } from '@/play/path'
import type { Treat } from '@/play/match-view'
import { boardSeenBy, HOOKAH_SLOT, plainSets, type BoardSetId, type Sets } from '@/shop'
import type { Gain } from '@/play/rewards'
import { createPicker } from './picking'
import { createQuality, levels } from './quality'
import { coinGeometry } from './reward-models'
import { RewardLayer } from './rewards'
import { buildTable, type TableParts } from './table'
import { badgeTexture, feltTextures, glintTexture, pearlTexture, shadowTexture, steamTexture, woodTextures } from './textures'
import { finishes, treatMaterials } from './treat-kit'
import { TrailLayer } from './trails'
import { arrangements, treatCorners, TreatLayer, type Arrangement } from './treats'

export type SceneStats = { calls: number; triangles: number; geometries: number; textures: number; frames: number; level: number; board: BoardSetId | null }
/** Sonuç bilinmiyorken zarlar bu renklerle havada döner. */
export type Waiting = { readonly waiting: readonly [Side, Side] }
type Point = { x: number; y: number }
/** Tüm ekran noktaları tarayıcı penceresine göredir, `clientX` ve `clientY` gibi. */
export type TableScene = {
  /** Son öğe gösterilecek tahtadır. Ekrandaki tahtadan oraya ara tahtalar üzerinden, adım adım gidilir. */
  /** `done` son pul inince bir kez çağrılır. */
  /** `instant`: ekran gizliyken olanlar oynatılmaz, pullar sessizce yerine konur. */
  setPath: (path: readonly Board[], viewer: Side, done?: () => void, instant?: boolean) => void
  setMarks: (marks: Marks, player: Side, hover?: Spot | null) => void
  /** `done` zarlar durunca bir kez çağrılır. Aynı `id` yeniden atılmaz. */
  setRoll: (roll: Roll | Waiting | null, animate: boolean, done?: () => void) => void
  pick: (at: Point) => Spot | null
  locate: (spot: Spot) => Point
  /** Yerin üst pulunu ekran noktasının altına taşır. */
  drag: (player: Side, spot: Spot, at: Point) => void
  /** Sürüklenen pulu yerine geri uçurur. */
  release: () => void
  setFrame: (frame: Frame, view: View) => void
  /** Masa lobideki görselin yerinden kendi yerine süzülür. Kutu pencereye göredir. */
  enter: (from: PictureBox) => void
  /** Oyuncuların pul ve zar takımları ile tahtaları. Bakan kendi özel tahtasını, yoksa rakibininkini görür. İlk `setFrame` öncesinde verilirse gölgelendiricileri açılışta derlenir. */
  setSets: (sets: Readonly<Record<Side, Sets>>) => void
  /** Tahtanın yanındaki ikramlar. `drop` ise yeni gelenler yukarıdan iner, değilse yerinde belirir. */
  setTreats: (treats: readonly Treat[], viewer: Side, drop: boolean) => void
  /** Kazanılan puan ve altın masanın üstünde bir kez belirir. */
  reward: (gains: readonly Gain[], viewer: Side) => void
  /** El bitince pirinç üzerinde bir kez dolaşan ışık. */
  glint: () => void
  /** Son çizimin maliyeti. `frames` boşta artmamalıdır. */
  stats: () => SceneStats
  dispose: () => void
}

const CHECKERS = 15
/** Rozetin okunur kaldığı en küçük CSS piksel boyu ve sahnedeki en küçük boyu. */
const BADGE = { pixels: 19, units: 0.78 }

/** Sürüklenen pulun taban yüksekliği, duran zarların üstünden geçer. */
const DRAG_HEIGHT = 0.7
const ENTER_MS = 900
const GLINT_MS = 1300
/** Bandın masaya göre darlığı ve eğikliği. */
const BAND = { narrow: 2.6, tilt: 0.35 }
/** Cihazın hızı bir kez öğrenilir, sonraki masalar aynı basamakla açılır. */
const quality = createQuality()
/** Kazanç yazısının rakam boyu: sahnede en az ve ekranda en az bu kadar CSS pikseli. */
const LABEL = { units: 1.35, pixels: 30, most: 2.3 }
/** Gölgenin kapladığı alan. İkram gelince tahtanın yanına da uzanır. */
const SHADOW = { table: { left: -11, right: 11, top: 10, bottom: -10 }, treats: { left: -12.5, right: 12.5, top: 12, bottom: -12 } }

/**
 * Masayı verilen canvas'a kurar. Çizim yalnız bir şey değişince yapılır, React durumuna dokunmaz.
 * WebGL 2 yoksa null döner.
 */
export function createTableScene(canvas: HTMLCanvasElement, onContact: (contact: Contact) => void = () => {}): TableScene | null {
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

  const fabric = { wood, cloth, environment: environment.texture, anisotropy }
  let board = boardLook(null, fabric)
  let boardId: BoardSetId | null = null
  const table = (Object.entries(buildTable()) as [keyof TableParts, BufferGeometry][]).map(([name, geometry]) => {
    const mesh = new Mesh<BufferGeometry, Material>(own(geometry), board.materials[name])
    mesh.castShadow = name === 'walnut'
    mesh.receiveShadow = true
    scene.add(mesh)
    return { name, mesh }
  })

  // Masanın altındaki yüzey görünmez, yalnız gölge taşır. Zemin rengi sayfadan gelir.
  const floor = own(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2))
  const cast = add(floor, new ShadowMaterial({ opacity: 0.32 }))
  cast.scale.set(60, 1, 60)
  cast.position.y = TABLE.bottom - 0.01
  const ambientShade = add(floor, new MeshBasicMaterial({ color: '#01090a', map: ground, transparent: true, opacity: 0.55, depthWrite: false }), { receive: false })
  ambientShade.scale.set((outer.right - outer.left) * 1.3, 1, outer.depth * 2 * 1.3)
  ambientShade.position.set((outer.left + outer.right) / 2, TABLE.bottom - 0.005, 0.15)

  const looks = { A: checkerLook('A', null, { pearl, anisotropy }), B: checkerLook('B', null, { pearl, anisotropy }) }
  const skins = { A: dieLook('A', null, anisotropy), B: dieLook('B', null, anisotropy) }
  const worn: Record<Side, Sets> = { A: plainSets, B: plainSets }
  const checkerMesh = (side: Side) => {
    const mesh = own(new InstancedMesh(looks[side].geometry, looks[side].material, CHECKERS))
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
    return mesh
  }
  const meshes = { A: checkerMesh('A'), B: checkerMesh('B') }
  // Cebin dibindeki küçük kakma, hangi rengin oraya toplandığını boşken de gösterir.
  const inlayDisc = own(new CylinderGeometry(0.34, 0.34, 0.03, 48))
  const markerMaterial = (side: Side) =>
    own(new MeshStandardMaterial({ color: looks[side].body, roughness: 0.35 }))
  const markerMaterials = { A: markerMaterial('A'), B: markerMaterial('B') }
  const markerRim = own(new MeshStandardMaterial({ color: board.accent, roughness: 0.6 }))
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
  scene.add(contacts)

  const marks = new MarkLayer(scene)
  marks.resources.forEach(own)
  const steam = own(steamTexture())
  const wakes = own(new CheckerTrailLayer(scene, steam))
  const pulls = new CheckerLayer(meshes, contacts, onContact, wakes)
  const trails = own(new TrailLayer(scene, steam))
  const dice = new DiceLayer(scene, skins, onContact, trails)
  const picker = own(createPicker())

  const finish = treatMaterials()
  Object.values(finish).forEach(own)
  const treats = new TreatLayer(scene, {
    materials: finish, steam, own,
    shade: { geometry: floor, material: own(new MeshBasicMaterial({ color: '#01090a', map: contact, transparent: true, opacity: 0.6, depthWrite: false })) },
  }, onContact)
  const prize = {
    // Saydam sırada ama derinlik yazarak çizilir: sayı rozetlerinin üstüne gelir, kendi içinde doğru örtüşür.
    label: own(new MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.15, transparent: true, envMapIntensity: 1.1 })),
    coin: own(new MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.9, envMapIntensity: 1.3 })),
  }
  const rewards = new RewardLayer(scene, { ...prize, own }, onContact)

  // Pirinç rengi ışık bandı, yalnız el bitince görünür. Boştayken çizim çağrısı eklemez.
  const band = own(glintTexture())
  band.matrixAutoUpdate = false
  const beam = new MeshBasicMaterial({
    color: board.sweep, map: band, transparent: true, opacity: 0.42, blending: AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false,
  })
  const sweep = add(new PlaneGeometry(outer.right - outer.left, outer.depth * 2).rotateX(-Math.PI / 2), beam, { receive: false })
  sweep.position.set((outer.left + outer.right) / 2, TABLE.rimTop, 0)
  sweep.renderOrder = 5
  sweep.visible = false

  const key = new DirectionalLight('#fff0da', 3)
  key.position.set(-8, 15, -7)
  key.castShadow = true
  Object.assign(key.shadow.camera, { ...SHADOW.table, near: 4, far: 34 })
  key.shadow.bias = -0.0004
  key.shadow.normalBias = 0.018
  setShadow()
  scene.add(key, key.target, new AmbientLight('#cfe0e0', 0.35))

  const badgeMaterials = new Map<number, SpriteMaterial>()
  const badges: { sprite: Sprite; badge: Badge }[] = []
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
  let frame: Frame | null = null
  let request = 0
  let frames = 0

  let viewer: Side = 'A'
  /** Turun başından ekrandaki tahtaya kadar gösterilenler ve sırada bekleyenler. */
  let shown: readonly Board[] = []
  let queue: Board[] = []
  let marked: { marks: Marks; player: Side; hover: Spot | null } = { marks: noMarks, player: 'A', hover: null }
  let rollId: number | null = null
  let rollDone: (() => void) | undefined
  let pathDone: (() => void) | undefined
  let entry: { from: PictureBox; start: number } | null = null
  let glintStart: number | null = null
  let look: View = 'capraz'
  /** Sıradaki atış, son pul inmeden başlamaz. */
  let nextRoll: { roll: Roll; mode: 'uc' | 'koy' | 'kur' } | null = null
  /** Bir şey yer değiştirdi, gölgeler ve pul matrisleri yenilenecek. */
  let stale = true

  /** Bakanın göreceği tahtayı serer. Masa ilk çizilene kadar beklenir, o zaman bakan ve takımlar bellidir. */
  function layBoard() {
    const next = boardSeenBy(viewer, worn)
    if (!frame || next === boardId) return
    const old = board
    boardId = next
    board = boardLook(next, fabric)
    for (const { name, mesh } of table) mesh.material = board.materials[name]
    markerRim.color.set(board.accent)
    beam.color.set(board.sweep)
    old.dispose()
  }

  function showNext(now: number, mode: 'uc' | 'koy' | 'kur') {
    const board = queue.shift()!
    const before = pulls.placed.badges
    const known = shown.indexOf(board)
    shown = known >= 0 ? shown.slice(0, known + 1) : [...shown, board]
    pulls.show(placeCheckers(board, viewer), now, mode)
    const same = (a: Badge, b: Badge) => a.x === b.x && a.z === b.z && a.count === b.count
    setBadges(pulls.moving ? pulls.placed.badges.filter(badge => before.some(old => same(old, badge))) : pulls.placed.badges)
  }

  function advance(now: number) {
    const moved = pulls.moving
    pulls.update(now)
    if (moved && !pulls.moving) setBadges(pulls.placed.badges)
    if (!pulls.moving && queue.length > 0) {
      showNext(now, 'uc')
      pulls.update(now)
    }
    if (nextRoll && !pulls.moving) {
      dice.throw(nextRoll.roll, now, nextRoll.mode)
      nextRoll = null
    }
    dice.update(now)
    if (treats.moving) {
      treats.update(now)
      aim(now)
    }
    const { marks: wanted, player, hover } = marked
    const resting = !pulls.moving && !dice.rolling && shown.length > 0
    marks.show(resting ? wanted : noMarks, hover, pulls.dragged, spot => pulls.top(player, spot), spot => landing(shown.at(-1)!, viewer, player, spot))
  }

  /** Masadan bağımsız ışık ve kamera hareketleri. Sürüyorsa true. */
  function direct(now: number): boolean {
    if (entry && frame) {
      const over = now - entry.start >= ENTER_MS
      aim(now)
      if (over) entry = null
    }
    if (treats.steaming) treats.steam(now)
    if (rewards.moving) rewards.update(now, camera)
    if (trails.moving) trails.update(now, camera)
    if (wakes.moving) wakes.update(now, camera)
    if (glintStart !== null) {
      const t = Math.min(1, (now - glintStart) / GLINT_MS)
      const { brass } = board.materials
      brass.envMapRotation.y = t === 1 ? 0 : t * t * (3 - 2 * t) * 2 * Math.PI
      brass.envMapIntensity = SHINE + 4 * Math.sin(Math.PI * t)
      // Bant soldan girer, sağdan çıkar. Uçlarda masanın tamamen dışındadır.
      band.matrix.set(BAND.narrow, BAND.tilt, 1.05 - (BAND.narrow + BAND.tilt + 1.1) * t * t * (3 - 2 * t), 0, 1, 0, 0, 0, 1)
      sweep.visible = t < 1
      if (t === 1) glintStart = null
    }
    return entry !== null || glintStart !== null || treats.steaming || rewards.moving || trails.moving || wakes.moving
  }

  /** Kadrajı masaya ve yanındaki ikramlara göre kurar. */
  function aim(now: number) {
    if (!frame) return
    if (entry) {
      const t = Math.min(1, (now - entry.start) / ENTER_MS)
      const progress = t * t * t * (t * (6 * t - 15) + 10)
      glideCamera(camera, frame, look, entry.from, progress, treats.corners(now, progress))
    } else frameCamera(camera, frame, look, treats.corners(now))
    sizeBadges()
  }

  /** Yerlerin tamamı doluyken masayı daha büyük bırakan diziliş. Yalnız ekrana bağlıdır, ikram eklendikçe yer değiştirmez. */
  function arrangementOf(next: Frame): Arrangement {
    const full = (['A', 'B'] as const).flatMap(seat => [0, 1, 2, HOOKAH_SLOT].map(slot => ({ treat: { seat, slot }, weight: 1 })))
    const probe = new PerspectiveCamera()
    const [row, column] = arrangements.map(arrangement => frameCamera(probe, next, look, treatCorners(viewer, full, arrangement)))
    return row! <= column! ? 'sira' : 'yan'
  }

  /** Gölge haritası küçülünce kenarın yumuşaklığı sahnede aynı genişlikte kalır. */
  function setShadow() {
    const size = levels[quality.level()]!.shadow
    key.shadow.radius = 3.5 * size / 2048
    if (key.shadow.mapSize.x === size) return
    key.shadow.mapSize.set(size, size)
    key.shadow.map?.dispose()
    key.shadow.map = null
  }

  function setSize({ width, height }: Frame) {
    renderer.setPixelRatio(Math.min(levels[quality.level()]!.ratio, window.devicePixelRatio))
    renderer.setSize(width, height, false)
  }

  /** Zar, el sonu ışığı ve yığın rozeti de masa açılırken bir kez çizilir. Yoksa gölgelendiricileri oyun sırasında derlenir ve hareket takılır. */
  function warm() {
    const badge = new Sprite(badgeMaterial(6))
    // İkram ve kazanç malzemeleri de şimdi derlenir, ilk çay inerken kare atlanmaz.
    const seed = coinGeometry()
    const coins = new InstancedMesh(seed, prize.coin, 1)
    const primer = new Group()
    primer.add(
      ...[...finishes.map(name => finish[name]), prize.label].map(material => Object.assign(new Mesh(seed, material), { castShadow: true, receiveShadow: true })),
      coins,
      new Sprite(own(new SpriteMaterial({ map: steam, transparent: true, depthWrite: false, toneMapped: false }))),
    )
    primer.scale.setScalar(0.01)
    primer.traverse(object => { object.frustumCulled = false })
    scene.add(badge, primer)
    const hidden: Object3D[] = []
    scene.traverse(object => { if (!object.visible) hidden.push(object) })
    for (const object of hidden) object.visible = true
    // Three.js gölge geçişinde ışık sayısını bir önceki kareden bilir, bu yüzden kalıcı gölgelendirici ikinci karede derlenir.
    for (let pass = 0; pass < 2; pass++) {
      renderer.shadowMap.needsUpdate = true
      renderer.render(scene, camera)
    }
    for (const object of hidden) object.visible = false
    scene.remove(badge, primer)
    // Örnek dizisinin tamponunu geometri değil mesh bırakır.
    coins.dispose()
    seed.dispose()
  }

  const render = () => {
    request = 0
    if (!frame) return
    const active = pulls.moving || queue.length > 0 || nextRoll !== null || dice.rolling || treats.moving
    if (active || stale) {
      stale = false
      advance(performance.now())
      renderer.shadowMap.needsUpdate = true
    }
    const directing = direct(performance.now())
    renderer.info.reset()
    renderer.render(scene, camera)
    frames++
    if (active || directing) {
      quality.frame(performance.now())
      invalidate()
    } else if (quality.settle()) {
      // Boyut değişince tuval silinir, bu yüzden aynı karede yeniden çizilir.
      setShadow()
      setSize(frame)
      stale = true
      render()
      return
    }
    if (!pulls.moving && queue.length === 0 && pathDone) {
      const done = pathDone
      pathDone = undefined
      done()
    }
    if (!dice.rolling && !nextRoll && rollDone) {
      const done = rollDone
      rollDone = undefined
      done()
    }
  }
  function invalidate() {
    if (request === 0) request = requestAnimationFrame(render)
  }
  const change = () => {
    stale = true
    invalidate()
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

  function setBadges(next: readonly Badge[]) {
    for (const { sprite } of badges.splice(0)) scene.remove(sprite)
    for (const badge of next) {
      const sprite = new Sprite(badgeMaterial(badge.count))
      sprite.position.set(badge.x, badge.y + 0.05, badge.z)
      sprite.renderOrder = 10
      scene.add(sprite)
      badges.push({ sprite, badge })
    }
    sizeBadges()
  }

  const ray = new Raycaster()
  const dragPlane = new Plane(new Vector3(0, 1, 0), -DRAG_HEIGHT - CHECKER.height / 2)
  /** Pencere noktasını canvas sınırlarına göre -1..1 aralığına çevirir. */
  function toView({ x, y }: Point): Vector2 {
    const box = canvas.getBoundingClientRect()
    return new Vector2((x - box.left) / box.width * 2 - 1, 1 - (y - box.top) / box.height * 2)
  }

  return {
    setPath(path, from, done, instant = false) {
      pathDone = done
      const turned = from !== viewer
      viewer = from
      layBoard()
      for (const { side, disc } of markers) disc.material = markerMaterials[side === 1 ? viewer : opponent(viewer)]
      if (shown.length === 0 || turned || instant || calm.matches) {
        queue = path.slice(-1)
        showNext(performance.now(), shown.length > 0 && !turned && !instant ? 'koy' : 'kur')
        shown = path
      } else {
        const steps = boardsBetween(shown, path)
        // Elle taşınan pul bırakıldığı yerden doğruca hedefe iner.
        queue = pulls.dragged ? steps.slice(-1) : [...steps]
        if (queue.length === 0) shown = path
      }
      change()
    },

    setMarks(next, player, hover = null) {
      marked = { marks: next, player, hover }
      pulls.raise(player, next.selected)
      change()
    },

    setRoll(roll, animate, done) {
      const thrown = roll && 'id' in roll ? roll : null
      if (roll && 'waiting' in roll && !calm.matches) dice.wait(roll.waiting, performance.now())
      else if (!thrown) dice.clear()
      else if (thrown.id !== rollId) nextRoll = { roll: thrown, mode: !animate ? 'kur' : calm.matches ? 'koy' : 'uc' }
      if (!thrown) nextRoll = null
      rollId = thrown?.id ?? null
      rollDone = done
      change()
    },

    pick(at) {
      if (!frame) return null
      const { x, y } = toView(at)
      return picker.pick(camera, x, y, pulls.placed, viewer, pulls.dragged)
    },

    locate(spot) {
      const box = canvas.getBoundingClientRect()
      if (!frame) return { x: box.left, y: box.top }
      const { x, y, z } = spotCenter(viewer, spot)
      const at = toPixels(camera, frame, x, y, z)
      return { x: box.left + at.x, y: box.top + at.y }
    },

    drag(player, spot, at) {
      ray.setFromCamera(toView(at), camera)
      const hit = ray.ray.intersectPlane(dragPlane, new Vector3())
      if (!hit) return
      const limit = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
      pulls.drag(player, spot, new Vector3(limit(hit.x, outer.left, outer.right), DRAG_HEIGHT, limit(hit.z, -outer.depth, outer.depth)), !calm.matches)
      change()
    },

    release() {
      pulls.release(performance.now(), !calm.matches)
      pulls.raise(marked.player, marked.marks.selected)
      change()
    },

    setFrame(next, view) {
      if (next.width < 1 || next.height < 1) return
      const first = frame === null
      if (frame && (frame.width !== next.width || frame.height !== next.height)) entry = null
      frame = next
      look = view
      layBoard()
      setSize(next)
      const now = performance.now()
      treats.arrange(arrangementOf(next), now)
      aim(now)
      // İkramların dizilişi değişmiş olabilir. Boş masanın gölgesi ekranla değişmez, yeniden çizilmez.
      if (treats.count > 0) stale = true
      // Boyut değişince tuval silinir, boş kare görünmesin diye hemen çizilir.
      cancelAnimationFrame(request)
      if (first) warm()
      render()
    },

    enter(from) {
      if (!frame || calm.matches) return
      const box = canvas.getBoundingClientRect()
      entry = { from: { ...from, left: from.left - box.left, top: from.top - box.top }, start: performance.now() }
      cancelAnimationFrame(request)
      render()
    },

    setSets(next) {
      let changed = false
      for (const side of ['A', 'B'] as const) {
        const { checkers, dice: die, board: laid } = next[side]
        changed ||= laid !== worn[side].board
        if (checkers !== worn[side].checkers) {
          const old = looks[side]
          looks[side] = checkerLook(side, checkers, { pearl, anisotropy })
          meshes[side].geometry = looks[side].geometry
          meshes[side].material = looks[side].material
          markerMaterials[side].color.set(looks[side].body)
          wakes.wear(side, checkers && checkerSets[checkers].trail)
          old.dispose()
          changed = true
        }
        if (die !== worn[side].dice) {
          const old = skins[side]
          skins[side] = dieLook(side, die, anisotropy)
          dice.wear(side, skins[side])
          trails.wear(side, die && diceSets[die].trail)
          old.dispose()
          changed = true
        }
        worn[side] = next[side]
      }
      layBoard()
      if (changed) change()
    },

    setTreats(next, from, drop) {
      if (next.length === 0 && treats.count === 0) return
      const now = performance.now()
      treats.show(next, from, now, drop && !calm.matches)
      Object.assign(key.shadow.camera, treats.count > 0 ? SHADOW.treats : SHADOW.table)
      key.shadow.camera.updateProjectionMatrix()
      aim(now)
      change()
    },

    reward(gains, from) {
      if (gains.length === 0 || calm.matches || !frame) return
      const pixels = toPixels(camera, frame, 1, 0, 0).x - toPixels(camera, frame, 0, 0, 0).x
      rewards.show(gains, from, Math.min(LABEL.most, Math.max(LABEL.units, LABEL.pixels / Math.max(1, pixels))), performance.now())
      invalidate()
    },

    glint() {
      if (calm.matches) return
      glintStart = performance.now()
      invalidate()
    },

    stats: () => ({
      calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, frames, level: quality.level(), board: boardId,
    }),

    dispose() {
      cancelAnimationFrame(request)
      frame = null
      key.shadow.dispose()
      for (const resource of new Set([...owned, board, ...Object.values(looks), ...Object.values(skins)])) resource.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
