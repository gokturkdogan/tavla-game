import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Euler, Fog, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, PointLight, Points, PointsMaterial, Quaternion, Vector3, type Object3D,
} from 'three'
import type { Claim, Pool } from '@/daily'
import { buildChest, CHEST } from './chest-model'
import { drawnTexture, TURN } from './drawn'
import { giftModel, type Gift, type Wearer } from './gift-model'
import { hash } from './noise'
import { coinGeometry, labelGeometry } from './reward-models'
import { createStage } from './shop-stage'

/** Arayüzün sese çevirdiği anlar: sandık titrer, kapak açılır, hediye yerine oturur. */
export type Moment = 'titre' | 'ac' | 'hediye'
export type ChestShow = {
  /** İstek sürerken sandık durmadan titrer. */
  charge: () => void
  /** Vazgeçilince ya da istek düşünce sandık yatışır. */
  calm: () => void
  open: (gift: Pick<Claim, 'gold' | 'item'>, on: (moment: Moment) => void) => void
  dispose: () => void
}

const { clamp, lerp, smoothstep } = MathUtils
/** Saniye. Titreme biter, kapak `RATTLE` anında açılır, her şey `END` anında durur. */
const [DROP, RATTLE, RISE, END] = [0.62, 0.7, 0.18, 9]
const MOUTH = CHEST.lift + CHEST.height
const BACK = '#0c262c'
/** Beklerken kaç kez kıpırdar. Sonra çizim durur. */
const NUDGES = 6
/** Anların kapağın açılışına göre yeri. */
const cues: readonly (readonly [Moment, number])[] = [['titre', -RATTLE], ['ac', 0], ['hediye', 1.2]]
const backOut = (t: number) => { const u = clamp(t, 0, 1) - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u }
const quintOut = (t: number) => 1 - (1 - clamp(t, 0, 1)) ** 5
/** Yaylı kapak: hızla açılır, dayanır, iki kez hafifçe seker. */
const swing = (t: number) => t <= 0 ? 0 : 1 - Math.exp(-5.2 * t) * Math.cos(9.5 * t)

type Flight = { readonly from: Vector3; readonly speed: Vector3; readonly time: number; readonly yaw: number; readonly spin: number; readonly delay: number; readonly rest: number }
const GRAVITY = 11
/** Paranın ineceği yer bellidir, hız ona göre bulunur. Hiçbiri sandığın içinden geçmez. */
const flights = (count: number): Flight[] => Array.from({ length: count }, (_, i) => {
  const roll = (n: number) => hash(i, n, 77)
  const angle = lerp(-0.42, Math.PI + 0.42, (i + roll(1)) / count)
  const reach = 1.75 + 1.25 * roll(2)
  const rest = 0.045 + 0.012 * (i % 3)
  const [from, to] = [new Vector3(0.7 * (roll(3) - 0.5), MOUTH, 0.3 * (roll(4) - 0.5)), new Vector3(reach * Math.cos(angle) * 1.05, rest, 0.35 + reach * 0.85 * Math.sin(angle))]
  const time = 0.85 + 0.4 * roll(5)
  const speed = to.clone().sub(from).divideScalar(time)
  speed.y += GRAVITY * time / 2
  return { from, speed, time, yaw: roll(6) * TURN, spin: (roll(7) < 0.5 ? -1 : 1) * (9 + 9 * roll(8)), delay: 0.22 * roll(9), rest }
})

type Spark = { readonly from: Vector3; readonly speed: Vector3; readonly born: number; readonly life: number; readonly color: Color }
/** İlk üçte biri kapakla birlikte patlar, kalanı ağızdan süzülür. */
const sparks = (count: number): Spark[] => Array.from({ length: count }, (_, i) => {
  const roll = (n: number) => hash(i, n, 131)
  const burst = i < count / 3
  const angle = roll(1) * TURN
  const push = burst ? 1.2 + 2.6 * roll(2) : 0.12 + 0.3 * roll(2)
  return {
    from: new Vector3(1.8 * (roll(3) - 0.5), MOUTH, 0.9 * (roll(4) - 0.5)),
    speed: new Vector3(push * Math.cos(angle), burst ? 1.8 + 3.4 * roll(5) : 0.45 + 0.7 * roll(5), push * 0.7 * Math.sin(angle)),
    born: burst ? 0.05 * roll(6) : 0.2 + 6.2 * roll(6),
    life: burst ? 0.7 + 0.9 * roll(7) : 1.6 + 1.4 * roll(7),
    color: new Color(['#ffd98a', '#fff3d0', '#ffb648'][i % 3]!),
  }
})

/** Sandığın ardında dönen ışık huzmeleri. Siyah zemin toplamalı karışımda görünmez. */
const rays = (anisotropy: number) => drawnTexture(512, anisotropy, (pen, { ground, light }) => {
  pen.fillStyle = ground
  pen.fillRect(-1, -1, 2, 2)
  const fade = pen.createRadialGradient(0, 0, 0, 0, 0, 1)
  fade.addColorStop(0, light)
  fade.addColorStop(0.3, '#8f7646')
  fade.addColorStop(1, ground)
  pen.fillStyle = fade
  for (let i = 0; i < 14; i++) {
    const [angle, half] = [i / 14 * TURN, 0.07 + 0.07 * hash(i, 1, 23)]
    pen.beginPath()
    pen.moveTo(0, 0)
    pen.lineTo(1.5 * Math.cos(angle - half), 1.5 * Math.sin(angle - half))
    pen.lineTo(1.5 * Math.cos(angle + half), 1.5 * Math.sin(angle + half))
    pen.fill()
  }
}, { ground: '#000000', light: '#fff0c4' })

/** Ağızdan yukarı açılan, kenarları ve ucu eriyen ışık sütunu. */
const pour = (anisotropy: number) => drawnTexture(256, anisotropy, (pen, { ground }) => {
  pen.fillStyle = ground
  pen.fillRect(-1, -1, 2, 2)
  const rows = 128
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1)
    const half = lerp(0.5, 0.98, t)
    const glow = (1 - t) ** 1.5
    const fade = pen.createLinearGradient(-half, 0, half, 0)
    for (let k = 0; k <= 8; k++) fade.addColorStop(k / 8, `rgb(255 255 255 / ${(glow * Math.sin(k / 8 * Math.PI) ** 1.6).toFixed(3)})`)
    pen.fillStyle = fade
    pen.fillRect(-1, lerp(-1, 1, t), 2, 2 / rows * 1.05)
  }
}, { ground: '#000000' })

/**
 * Günlük hediyenin sandığı: düşer, kıpırdar, açılır, içinden ışık, altın ve hediyenin kendisi yükselir.
 * Hediyeyi sunucu seçer, sahne yalnız gösterir. Hareketi azaltan oyuncu tek kare görür. WebGL 2 yoksa null döner.
 */
export function createChestShow(canvas: HTMLCanvasElement, kind: Pool | 'altin', wearer: Wearer): ChestShow | null {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const font = getComputedStyle(canvas).fontFamily
  let gone = false
  let mode: 'bekle' | 'titre' | 'ac' = 'bekle'
  let since = performance.now()
  const landed = since
  let hear: (moment: Moment) => void = () => {}
  let present: (claim: Pick<Claim, 'gold' | 'item'>) => Promise<void> = async () => {}

  const view = { eye: { x: 0, y: 4, z: 12 }, target: { x: 0, y: 1, z: 0 }, ground: { y: 0, size: 70 }, light: { x: 0, reach: 4.6 } }
  const show = createStage(canvas, view, ({ scene, anisotropy, glow, cloth, environment }) => {
    scene.background = new Color(BACK)
    scene.fog = new Fog(BACK, 13, 34)
    // Çizim sırası: zemin, üstüne huzmeler, en son sandık ve hediye. Huzme zemini kesmez, sandığın önüne de geçmez.
    const front = <T extends Object3D>(object: T): T => {
      object.traverse(part => { part.renderOrder = 2 })
      return object
    }
    const chest = buildChest(kind, anisotropy)
    scene.add(front(chest.group))

    const lamp = new PointLight('#ffce7a', 0, 9, 1.6)
    lamp.position.set(0, MOUTH + 0.15, 0.1)
    scene.add(lamp)

    const beams = rays(anisotropy)
    const shine = { transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false, opacity: 0 } as const
    const sheet = new PlaneGeometry(1, 1)
    const halos = [1, -1].map(turn => {
      const halo = new Mesh(sheet, new MeshBasicMaterial({ ...shine, transparent: false, opacity: 1, depthTest: false, map: beams, color: turn > 0 ? '#ffd27a' : '#ffab4a' }))
      halo.renderOrder = 1
      halo.position.set(0, 2.5, -2.3)
      scene.add(halo)
      return halo
    })
    const bloom = new Mesh(sheet, new MeshBasicMaterial({ ...shine, map: glow, color: '#ffc766' }))
    bloom.position.set(0, MOUTH + 0.2, 0.2)
    // Kapak aralığından sızan ışık.
    const seam = new Mesh(sheet, new MeshBasicMaterial({ ...shine, map: glow, color: '#ffd98a' }))
    seam.position.set(0, MOUTH + 0.03, CHEST.depth / 2 + 0.12)
    const pillar = pour(anisotropy)
    const shaft = new Mesh(sheet, new MeshBasicMaterial({ ...shine, map: pillar, color: '#ffc870' }))
    shaft.position.set(0, MOUTH + 1.5, -0.1)
    shaft.scale.set(4.4, 3.4, 1)
    scene.add(bloom, seam, shaft)

    const coin = coinGeometry()
    const metal = new MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.27, envMapIntensity: 1.3 })
    const COIN = 0.42
    const heap = new InstancedMesh(coin, metal, 46)
    const [matrix, spot, turn, size, euler] = [new Matrix4(), new Vector3(), new Quaternion(), new Vector3(), new Euler()]
    for (let i = 0; i < heap.count; i++) {
      const [x, z] = [2 * hash(i, 1, 5) - 1, 2 * hash(i, 2, 5) - 1]
      const pile = 0.34 * (1 - 0.6 * x * x) * (1 - 0.4 * z * z) * (i / heap.count)
      heap.setMatrixAt(i, matrix.compose(
        spot.set(x * 0.92, CHEST.lift + 0.5 + pile, z * 0.48),
        turn.setFromEuler(euler.set(-Math.PI / 2 + 0.9 * (hash(i, 3, 5) - 0.5), 0.9 * (hash(i, 4, 5) - 0.5), 0)),
        size.setScalar(COIN),
      ))
    }
    heap.receiveShadow = true
    chest.group.add(front(heap))

    const thrown = flights(26)
    const shower = new InstancedMesh(coin, metal, thrown.length)
    shower.instanceMatrix.setUsage(DynamicDrawUsage)
    shower.castShadow = true
    shower.frustumCulled = false
    scene.add(front(shower))

    const dust = sparks(120)
    const cloud = new BufferGeometry()
    const [places, tones] = [new Float32Array(dust.length * 3), new Float32Array(dust.length * 3)]
    cloud.setAttribute('position', new BufferAttribute(places, 3).setUsage(DynamicDrawUsage))
    cloud.setAttribute('color', new BufferAttribute(tones, 3).setUsage(DynamicDrawUsage))
    const speck = new PointsMaterial({ ...shine, opacity: 1, map: glow, size: 0.34, vertexColors: true })
    const motes = new Points(cloud, speck)
    motes.frustumCulled = false
    scene.add(motes)

    const flat = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2)
    const [up, side] = [new Vector3(0, 1, 0), new Vector3(1, 0, 0)]
    const spun = new Quaternion()
    const throwCoins = (t: number) => {
      thrown.forEach(({ from, speed, time, yaw, spin, delay, rest }, i) => {
        const at = t - delay
        const fly = clamp(at, 0, time)
        spot.copy(from).addScaledVector(speed, fly)
        spot.y -= GRAVITY * fly * fly / 2
        // Yere değince bir kez seker.
        const hop = at - time
        if (hop > 0) spot.y = rest + Math.max(0, 1.3 * hop - GRAVITY * hop * hop / 2)
        turn.setFromAxisAngle(up, yaw).multiply(spun.setFromAxisAngle(side, spin * (time - fly))).multiply(flat)
        shower.setMatrixAt(i, matrix.compose(spot, turn, size.setScalar(at <= 0 ? 0 : COIN * Math.min(1, 0.4 + at * 4))))
      })
      shower.instanceMatrix.needsUpdate = true
    }
    const drift = (t: number) => {
      dust.forEach(({ from, speed, born, life, color }, i) => {
        const age = (t - born) / life
        const lit = age <= 0 || age >= 1 ? 0 : Math.min(1, age * 8) * (1 - age) ** 1.4
        const s = Math.max(0, t - born)
        const drag = (1 - Math.exp(-1.5 * s)) / 1.5
        places.set([from.x + speed.x * drag, from.y + speed.y * drag, from.z + speed.z * drag], i * 3)
        tones.set([color.r * lit, color.g * lit, color.b * lit], i * 3)
      })
      cloud.getAttribute('position').needsUpdate = cloud.getAttribute('color').needsUpdate = true
    }

    const stand = new Group()
    stand.rotation.order = 'YXZ'
    const plate = new Group()
    scene.add(front(stand), front(plate))
    let gift: Gift | null = null
    const told = new Set<Moment>()
    const owned: { dispose: () => void }[] = [
      ...chest.owned, beams, pillar, sheet, coin, metal, cloud, speck, heap, shower, ...[...halos, bloom, seam, shaft].map(({ material }) => material),
    ]
    present = async claim => {
      const made = await giftModel(claim, { anisotropy, cloth, environment, wearer, font })
      if (gone) return made.owned.forEach(resource => resource.dispose())
      gift = made
      stand.add(front(made.object))
      const words = labelGeometry('altin', claim.gold, '#ffd05a', '#f3e8d2')
      plate.add(front(new Mesh(words, metal)))
      owned.push(...made.owned, words)
    }

    return {
      play() {},
      update(now, camera) {
        const age = still ? 99 : (now - landed) / 1000
        const spent = (now - since) / 1000
        // Kapağın açıldığı andan beri geçen süre.
        const t = mode !== 'ac' ? -9 : still ? END : spent - RATTLE
        const opened = t > 0
        const settle = opened ? 1 - smoothstep(t, END - 3.5, END) : 0

        // Düşüş ve iki sekme.
        const fall = age / DROP
        const bounce = fall < 1 ? 3.4 * (1 - fall * fall) : fall < 1.6 ? 0.3 * Math.sin((fall - 1) / 0.6 * Math.PI) : fall < 1.95 ? 0.07 * Math.sin((fall - 1.6) / 0.35 * Math.PI) : 0
        const beat = (age - 1.9) % 2.3
        const nudging = mode === 'bekle' && !still && age > 1.9 && age < 1.9 + NUDGES * 2.3
        const force = still || opened ? 0 : mode === 'bekle' ? (nudging && beat < 0.6 ? 0.45 * Math.sin(beat / 0.6 * Math.PI) : 0) : mode === 'titre' ? 0.6 : 0.6 + 0.7 * spent / RATTLE
        const recoil = opened ? Math.exp(-7 * t) * Math.sin(20 * t) : 0
        chest.group.rotation.z = 0.045 * force * Math.sin(now / 1000 * 47)
        chest.group.rotation.x = 0.018 * force * Math.sin(now / 1000 * 39)
        chest.group.position.y = bounce + 0.05 * force * Math.abs(Math.sin(now / 1000 * 31)) - 0.03 * recoil
        chest.group.scale.set(1 + 0.03 * recoil, 1 - 0.05 * recoil, 1 + 0.03 * recoil)
        const ajar = 0.09 * force * (0.6 + 0.4 * Math.sin(now / 1000 * 53))
        chest.lid.rotation.x = -(opened ? lerp(0.1, 1.92, swing(t)) : ajar)

        const flare = opened ? Math.exp(-2.6 * t) : 0
        lamp.intensity = opened ? 7 + 34 * flare : 26 * force
        seam.material.opacity = opened ? 0 : Math.min(1, 0.95 * force)
        seam.scale.set(3.1, 0.42 + 0.3 * force, 1)
        seam.position.y = MOUTH + 0.03 + chest.group.position.y
        const grown = opened ? quintOut(t / 0.9) : 0
        bloom.material.opacity = grown * (0.34 + 0.5 * flare)
        bloom.scale.set(4.2 + 3 * flare, 2.4 + 3 * flare, 1)
        shaft.material.opacity = grown * (0.5 + 0.35 * flare)
        shaft.rotation.y = camera.rotation.y
        halos.forEach((halo, i) => {
          halo.material.color.set(i === 0 ? '#ffd27a' : '#ffab4a').multiplyScalar(grown * (i === 0 ? 0.5 : 0.3))
          halo.scale.setScalar(grown * (i === 0 ? 9.5 : 7.5))
          // Dönüş giderek yavaşlar, son karede durmuş olur.
          halo.quaternion.copy(camera.quaternion)
          halo.rotateZ((i === 0 ? 1 : -1) * 1.5 * quintOut(t / (END * 1.6)))
        })
        throwCoins(t)
        drift(still ? -1 : t)

        // Kamera kapalı sandığa yakındır, açılınca hediyeye yer açar.
        const wide = opened ? smoothstep(t, -0.05, 0.75) : 0
        const [tall, broad] = [lerp(3, 4.95, wide), lerp(3.9, 4.9, wide)]
        const distance = Math.max(tall, broad / camera.aspect) / (2 * Math.tan(camera.fov * Math.PI / 360))
        const swayed = still ? 0 : settle * 0.1 * Math.sin(Math.max(0, t) * 0.7)
        const [azimuth, pitch] = [lerp(-0.48, -0.1, wide) + swayed, lerp(0.34, 0.25, wide)]
        const look = lerp(0.82, 2.08, wide)
        const shock = opened && !still ? 0.05 * Math.exp(-6 * t) * Math.sin(70 * t) : 0
        camera.position.set(distance * Math.sin(azimuth) * Math.cos(pitch), look + distance * Math.sin(pitch) + shock, distance * Math.cos(azimuth) * Math.cos(pitch))
        camera.lookAt(0, look + shock, 0)

        if (gift) {
          const rise = t - RISE
          const lift = backOut(rise / 0.95)
          const calm = settle * smoothstep(rise, 0.6, 1.6)
          stand.position.set(0, lerp(0.85, 3.02, lift) + 0.06 * calm * Math.sin(2.1 * rise), 0.25)
          // Açılmadan önce de görünmez küçüklükte çizilir, gölgelendirici açılış anında derlenmez.
          stand.scale.setScalar(rise <= 0 ? 0.001 : lerp(0.12, 1, clamp(lift, 0, 1.15)))
          const spin = quintOut(rise / 2.6)
          stand.rotation.set(-0.12, azimuth + (gift.sway ? gift.turns * TURN * (spin - 1) + 0.42 * calm * Math.sin(1.3 * (rise - 1)) : 0), 0)
          const loose = quintOut(rise / (END - RISE))
          gift.parts.forEach((part, i) => { part.rotation.y = (i % 2 ? 1 : -1) * 3 * TURN * (1 - loose) })
          const pop = backOut((t - 1.15) / 0.5)
          plate.position.set(0.2 * Math.sin(azimuth), 0.62, CHEST.depth / 2 + 0.75)
          plate.rotation.set(-pitch * 0.6, azimuth, 0)
          plate.scale.setScalar(t < 1.15 ? 0.001 : 0.62 * pop)
        }

        if (mode === 'ac') for (const [moment, at] of cues) {
          if (t < at || told.has(moment)) continue
          told.add(moment)
          hear(moment)
        }
        if (still) return false
        return mode === 'ac' ? t < END : mode === 'titre' || age < 1.9 || nudging
      },
      owned,
    }
  })
  if (!show) return null

  let opening = false
  return {
    charge() {
      if (mode === 'ac') return
      mode = 'titre'
      since = performance.now()
      show.play()
    },
    calm() {
      if (opening) return
      mode = 'bekle'
      show.play()
    },
    open(claim, on) {
      if (opening) return
      opening = true
      this.charge()
      present(claim).then(() => {
        if (gone) return
        hear = on
        mode = 'ac'
        // Sandık yere inmeden açılmaz.
        since = Math.max(performance.now(), landed + DROP * 1950)
        show.play()
      }).catch(() => { if (!gone) on('hediye') })
    },
    dispose() {
      gone = true
      show.dispose()
    },
  }
}
