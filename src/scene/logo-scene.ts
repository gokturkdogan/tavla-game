import {
  AmbientLight, BoxGeometry, CanvasTexture, DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, SRGBColorSpace, Vector3, WebGLRenderer, type BufferGeometry, type Material,
} from 'three'
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import { brand } from '@/brand'
import { checkerGeometry } from './checkers'
import { dieGeometry } from './dice'
import { faceUp, reach } from './dice-motion'
import { studioEnvironment } from './environment'
import { CHECKER } from './layout'
import { logoLetters } from './logo-letters'
import { woodTextures } from './textures'

// E-postadaki hareketli logo. Kareler scripts/marka/logo.mjs ile çekilir, oyuna girmez.

/** Döngü saniyesi. Başı ve sonu aynı duruştur, ilk kare tek başına da tam logodur. */
export const LOGO_SECONDS = 5

const { petrol, kiremit } = brand.colors
const CAP = 2.3
const unit = CAP / 1000
const axisX = new Vector3(1, 0, 0)

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const smooth = (value: number) => value * value * value * (value * (value * 6 - 15) + 10)
const span = (time: number, start: number, length: number) => clamp((time - start) / length)
const arc = (progress: number) => 4 * progress * (1 - progress)

/** Yükselip inen, ardından `bounces` kadar küçülerek seken yükseklik. */
function hop(time: number, start: number, length: number, height: number, bounces: readonly number[]) {
  let y = height * arc(span(time, start, length))
  let from = start + length
  for (const part of bounces) {
    const lasts = length * Math.sqrt(part)
    y += height * part * arc(span(time, from, lasts))
    from += lasts
  }
  return y
}

/** Keçe ve haneler. Arkaya doğru zeminin düz petrolüne karışır. */
function boardTexture(width: number, depth: number) {
  const scale = 128
  const canvas = document.createElement('canvas')
  canvas.width = width * scale
  canvas.height = depth * scale
  const context = canvas.getContext('2d')!
  context.scale(scale, scale)
  context.fillStyle = '#17474b'
  context.fillRect(0, 0, width, depth)
  const step = 1.36
  const count = Math.ceil(width / step)
  const left = (width - count * step) / 2
  for (let i = 0; i < count; i++) {
    for (const back of [true, false]) {
      context.fillStyle = (i % 2 === 0) === back ? '#9a4c36' : '#a3936c'
      context.beginPath()
      context.moveTo(left + i * step + 0.06, back ? 0 : depth)
      context.lineTo(left + (i + 1) * step - 0.06, back ? 0 : depth)
      context.lineTo(left + (i + 0.5) * step, back ? depth * 0.47 : depth * 0.56)
      context.fill()
    }
  }
  const fade = context.createLinearGradient(0, 0, 0, depth * 0.5)
  fade.addColorStop(0, 'rgb(0 0 0 / 1)')
  fade.addColorStop(1, 'rgb(0 0 0 / 0)')
  context.globalCompositeOperation = 'destination-out'
  context.fillStyle = fade
  context.fillRect(0, 0, width, depth)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  return map
}

/** Harf yüzlerinden geçen eğik ışık şeridi. Harflerin dokusu yazının kendi koordinatındadır, şerit bütün yazıyı tek parça tarar. */
function sheenTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const context = canvas.getContext('2d')!
  context.fillStyle = '#000'
  context.fillRect(0, 0, 256, 256)
  const band = context.createLinearGradient(90, 0, 166, 24)
  band.addColorStop(0, '#000')
  band.addColorStop(0.5, '#fff')
  band.addColorStop(1, '#000')
  context.fillStyle = band
  context.fillRect(0, 0, 256, 256)
  const map = new CanvasTexture(canvas)
  map.repeat.set(1 / 2200, 1 / 2200)
  return map
}

export type LogoScene = { draw(time: number): void; dispose(): void }

export function createLogoScene(canvas: HTMLCanvasElement, width: number, height: number): LogoScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.setSize(width, height, false)
  renderer.setClearColor(petrol)
  const scene = new Scene()
  scene.environment = studioEnvironment(renderer).texture
  scene.environmentIntensity = 0.8

  const key = new DirectionalLight('#fff0da', 3.1)
  key.position.set(-5, 11, 8)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.radius = 5
  key.shadow.bias = -0.0004
  key.shadow.normalBias = 0.02
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 7, bottom: -7, near: 1, far: 30 })
  scene.add(key, new AmbientLight('#cfe0e0', 0.3))

  const add = (parent: Group | Scene, geometry: BufferGeometry, material: Material | Material[], cast = true) => {
    const mesh = new Mesh(geometry, material)
    mesh.castShadow = cast
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  // Tahta: keçe, öndeki ceviz çerçeve ve pirinç fileto.
  const wood = woodTextures(8)
  const [boardWidth, boardDepth, front] = [18, 8.4, 4.05]
  const felt = add(scene, new PlaneGeometry(boardWidth, boardDepth).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: boardTexture(boardWidth, boardDepth), transparent: true, roughness: 1, envMapIntensity: 0.55 }), false)
  felt.position.z = front - boardDepth / 2
  const walnut = new MeshPhysicalMaterial({ map: wood.walnut, normalMap: wood.normal, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 })
  const brass = new MeshStandardMaterial({ color: '#e6c183', metalness: 1, roughness: 0.3, envMap: scene.environment, envMapIntensity: 1.5 })
  add(scene, new BoxGeometry(boardWidth, 0.5, 1.2), walnut).position.set(0, 0.05, front + 0.66)
  add(scene, new BoxGeometry(boardWidth, 0.34, 0.07), brass, false).position.set(0, 0.05, front + 0.03)

  // Harfler: fildişi yüz, pirinç pah ve kenar.
  const sheen = sheenTexture()
  const ivory = new MeshPhysicalMaterial({ color: '#fff3dc', roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.2, emissive: '#fff1cf', emissiveMap: sheen, emissiveIntensity: 0 })
  const loader = new SVGLoader()
  const word = new Group()
  word.rotation.x = -0.12
  word.position.z = -0.35
  scene.add(word)
  const letters = logoLetters.map(d => {
    const { paths } = loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`)
    const geometry = new ExtrudeGeometry(paths.flatMap(path => SVGLoader.createShapes(path)), {
      depth: 230, curveSegments: 10, bevelEnabled: true, bevelThickness: 26, bevelSize: 17, bevelOffset: -3, bevelSegments: 4,
    })
    geometry.scale(unit, unit, unit)
    geometry.computeBoundingBox()
    const { min, max } = geometry.boundingBox!
    const middle = (min.x + max.x) / 2
    geometry.translate(-middle, 0, -(min.z + max.z) / 2)
    const pivot = new Group()
    pivot.position.x = middle - 3425 / 2 * unit
    add(pivot, geometry, [ivory, brass])
    word.add(pivot)
    return pivot
  })

  const dieMaterial = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2 })
  const DIE = 1.5
  const dice = [
    { colors: ['#f8eed9', kiremit], x: 3.15, z: 2.5, yaw: 0.42, start: 1.05, height: 2.7, drift: -1.7, axis: new Vector3(0.75, 0.25, 0.6).normalize(), turns: 2 },
    { colors: [kiremit, '#f8eed9'], x: 4.45, z: 1.75, yaw: -0.3, start: 1.25, height: 2.6, drift: -1.5, axis: new Vector3(0.6, -0.3, -0.75).normalize(), turns: 2 },
  ].map(die => {
    const mesh = add(scene, dieGeometry(die.colors[0]!, die.colors[1]!), dieMaterial)
    mesh.scale.setScalar(DIE)
    return { ...die, mesh, rest: faceUp(6, die.yaw) }
  })

  const pearl = new MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.22, vertexColors: true })
  const ebony = new MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.3, vertexColors: true })
  const light = checkerGeometry({ body: '#f6ecd8', ring: '#a98d58', edge: '#f6ecd8' })
  const dark = checkerGeometry({ body: '#201a18', ring: '#b08d50', edge: '#c9a566' })
  const PUCK = 1.45
  const thick = CHECKER.height * PUCK
  const checkers = [
    { geometry: dark, material: ebony, x: -4.2, y: 0, z: 1.95, start: 0, height: 0 },
    { geometry: light, material: pearl, x: -4.15, y: thick, z: 1.92, start: 1.75, height: 1.9 },
    { geometry: light, material: pearl, x: -2.95, y: 0, z: 2.75, start: 0, height: 0 },
    { geometry: dark, material: ebony, x: -3, y: thick, z: 2.72, start: 2, height: 1.35 },
  ].map(checker => {
    const pivot = new Group()
    add(pivot, checker.geometry, checker.material).position.y = -CHECKER.height / 2
    pivot.scale.setScalar(PUCK)
    scene.add(pivot)
    return { ...checker, pivot }
  })

  const camera = new PerspectiveCamera(21, width / height, 1, 60)
  camera.position.set(0, 6.6, 15)
  camera.lookAt(0, 0.98, 0.4)

  const spin = new Quaternion()
  return {
    draw(time) {
      letters.forEach((letter, i) => {
        const start = 0.35 + i * 0.14
        letter.position.y = hop(time, start, 0.85, 0.85, [0.07])
        letter.rotation.y = 2 * Math.PI * smooth(span(time, start, 0.95))
      })
      for (const die of dice) {
        const flight = span(time, die.start, 1.05)
        const turn = smooth(span(time, die.start - 0.02, 1.25))
        die.mesh.quaternion.copy(spin.setFromAxisAngle(die.axis, 2 * Math.PI * die.turns * turn)).multiply(die.rest)
        const lift = hop(time, die.start, 1.05, die.height, [0.09, 0.02])
        die.mesh.position.set(die.x + die.drift * Math.sin(Math.PI * flight), reach(die.mesh.quaternion) * DIE + lift, die.z + 1.1 * Math.sin(Math.PI * flight))
      }
      for (const { pivot, x, y, z, start, height: rise } of checkers) {
        pivot.position.set(x, y + thick / 2 + (rise && hop(time, start, 0.85, rise, [0.05])), z)
        pivot.quaternion.setFromAxisAngle(axisX, rise ? 2 * Math.PI * smooth(span(time, start, 0.85)) : 0)
      }
      // Işık, her şey durunca yazının üstünden bir kez geçer.
      const sweep = smooth(span(time, 3.1, 1.3))
      sheen.offset.x = 1.1 - 3.1 * sweep
      ivory.emissiveIntensity = sweep > 0 && sweep < 1 ? 1.5 : 0
      brass.envMapRotation.y = 2 * Math.PI * sweep
      renderer.render(scene, camera)
    },
    dispose() { renderer.dispose(); renderer.forceContextLoss() },
  }
}
