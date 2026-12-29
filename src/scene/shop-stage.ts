import {
  AmbientLight, DirectionalLight, Mesh, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, SRGBColorSpace, WebGLRenderer,
  type Texture,
} from 'three'
import { studioEnvironment } from './environment'
import { feltTextures, steamTexture } from './textures'

type Disposable = { dispose: () => void }
type Place = { readonly x: number; readonly y: number; readonly z: number }
/** Kutudaki gösteri. `play` baştan oynatır. */
export type Show = { play: () => void; dispose: () => void }
type Act = {
  play: () => void
  /** Kareyi hazırlar. Oynayan bir şey kaldıysa true döner. */
  update: (now: number, camera: PerspectiveCamera) => boolean
  readonly owned: readonly Disposable[]
}
/** `glow`: kıvılcımların yumuşak ışık lekesi. Sahne bırakır. */
type Kit = { readonly scene: Scene; readonly anisotropy: number; readonly glow: Texture; readonly cloth: ReturnType<typeof feltTextures>; readonly environment: Texture }
type View = {
  readonly eye: Place
  readonly target: Place
  /** Keçenin yüksekliği ve boyu. */
  readonly ground?: { readonly y: number; readonly size: number }
  /** Işığın baktığı yer ve gölgenin ondan uzanabildiği kadarı. */
  readonly light?: { readonly x: number; readonly reach: number }
}

/** Gösterinin ortası. */
export const STAGE_X = 3.72

/**
 * Dükkân kutusundaki küçük keçe parçası: masadaki ışık, gölge ve kumaş. Yalnız gösteri oynarken çizer.
 * WebGL 2 yoksa null döner.
 */
export function createStage(canvas: HTMLCanvasElement, { eye, target, ground = { y: 0, size: 24 }, light = { x: STAGE_X, reach: 5 } }: View, build: (kit: Kit) => Act): Show | null {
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
  key.target.position.set(light.x, 0, 0)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.radius = 3
  key.shadow.normalBias = 0.012
  Object.assign(key.shadow.camera, { left: -light.reach, right: light.reach, top: light.reach, bottom: -light.reach, near: 4, far: 34 })
  scene.add(key, key.target, new AmbientLight('#cfe0e0', 0.35))

  const cloth = feltTextures(anisotropy)
  const plane = new PlaneGeometry(ground.size, ground.size).rotateX(-Math.PI / 2)
  // Kumaş iki birimde bir yinelenir. Dokunun kendisi değişmez, tahtanın keçesi de onu kullanır.
  const weave = plane.getAttribute('uv')
  for (let i = 0; i < weave.count; i++) weave.setXY(i, weave.getX(i) * ground.size / 2, weave.getY(i) * ground.size / 2)
  const floor = new Mesh(
    plane,
    new MeshStandardMaterial({ color: '#215761', map: cloth.color, normalMap: cloth.normal, roughness: 1, envMapIntensity: 0.7 }),
  )
  floor.receiveShadow = true
  floor.position.set(light.x, ground.y, 0)
  scene.add(floor)

  const camera = new PerspectiveCamera(18, 1, 1, 60)
  camera.position.set(eye.x, eye.y, eye.z)
  camera.lookAt(target.x, target.y, target.z)

  const glow = steamTexture()
  const act = build({ scene, anisotropy, glow, cloth, environment: environment.texture })

  let frame = 0
  let gone = false
  const draw = (now: number) => {
    frame = 0
    const playing = act.update(now, camera)
    renderer.render(scene, camera)
    if (playing) ask()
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
    play() {
      act.play()
      ask()
    },
    dispose() {
      gone = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      for (const resource of [...act.owned, environment, cloth.color, cloth.normal, floor.geometry, floor.material, glow, key.shadow]) resource.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
