import {
  AmbientLight, DirectionalLight, Mesh, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, SRGBColorSpace, WebGLRenderer,
} from 'three'
import type { Dice } from '@/game'
import type { DiceSetId } from '@/shop'
import { DiceLayer } from './dice'
import { diceSets } from './dice-sets'
import { dieLook } from './die-look'
import { studioEnvironment } from './environment'
import { feltTextures, steamTexture } from './textures'
import { TrailLayer } from './trails'

/** Gösterilen sonuçlar. Yalnız vitrindir, maçın zarını her zaman sunucu atar. */
const shown: readonly Dice[] = [[6, 5], [3, 3], [6, 6], [4, 1], [5, 5], [2, 6]]
/** Zarların düştüğü yer ve kameranın yeri. */
const SPOT = { x: 3.72, y: 0.55, z: 0 }
const EYE = { x: 3.4, y: 6.6, z: 8.8 }

export type DiceShow = { roll: () => void; dispose: () => void }

/**
 * Mağazadaki canlı atış: masadaki zar, iz ve ışıkla küçük bir keçe parçası. Açık taraf solda, koyu taraf sağda durur.
 * Yalnız zar veya iz oynarken çizer. WebGL 2 yoksa null döner.
 */
export function createDiceShow(canvas: HTMLCanvasElement, id: DiceSetId): DiceShow | null {
  const context = canvas.getContext('webgl2', { antialias: true })
  if (!context) return null
  const renderer = new WebGLRenderer({ canvas, context })
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())

  const scene = new Scene()
  const environment = studioEnvironment(renderer)
  scene.environment = environment.texture
  scene.environmentIntensity = 0.85
  const key = new DirectionalLight('#fff0da', 3)
  key.position.set(-8, 15, 4)
  key.target.position.set(SPOT.x, 0, 0)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.radius = 3
  key.shadow.normalBias = 0.012
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 4, far: 34 })
  scene.add(key, key.target, new AmbientLight('#cfe0e0', 0.35))

  const cloth = feltTextures(anisotropy)
  for (const map of [cloth.color, cloth.normal]) map.repeat.set(12, 12)
  const floor = new Mesh(
    new PlaneGeometry(24, 24).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({ color: '#215761', map: cloth.color, normalMap: cloth.normal, roughness: 1, envMapIntensity: 0.7 }),
  )
  floor.receiveShadow = true
  floor.position.x = SPOT.x
  scene.add(floor)

  const skins = { A: dieLook('A', id, anisotropy), B: dieLook('B', id, anisotropy) }
  const glow = steamTexture()
  const trails = new TrailLayer(scene, glow)
  for (const side of ['A', 'B'] as const) trails.wear(side, diceSets[id].trail)
  const dice = new DiceLayer(scene, skins, () => {}, trails)

  const camera = new PerspectiveCamera(18, 1, 1, 60)
  camera.position.set(EYE.x, EYE.y, EYE.z)
  camera.lookAt(SPOT.x, SPOT.y, SPOT.z)

  let turn = 0
  let frame = 0
  let gone = false
  const draw = (now: number) => {
    frame = 0
    dice.update(now)
    trails.update(now, camera)
    renderer.render(scene, camera)
    if (dice.rolling || trails.moving) ask()
  }
  const ask = () => { if (!gone) frame ||= requestAnimationFrame(draw) }

  const observer = new ResizeObserver(() => {
    const [width, height] = [canvas.clientWidth, canvas.clientHeight]
    if (width === 0 || height === 0) return
    renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    ask()
  })
  observer.observe(canvas)

  return {
    roll() {
      dice.throw({ id: turn, dice: shown[turn % shown.length]!, colors: ['A', 'B'] }, performance.now(), 'uc')
      turn += 1
      ask()
    },
    dispose() {
      gone = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      for (const resource of [environment, cloth.color, cloth.normal, floor.geometry, floor.material, skins.A, skins.B, glow, trails, key.shadow]) resource.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
