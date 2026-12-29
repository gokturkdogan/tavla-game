import {
  AmbientLight, DirectionalLight, Mesh, MeshBasicMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, SRGBColorSpace, WebGLRenderer,
  type Object3D, type Texture,
} from 'three'
import { studioEnvironment } from './environment'
import { shadowTexture } from './textures'

export type Shot = {
  readonly objects: readonly Object3D[]
  /** Bakılan yükseklik, kameranın yeri ve yakınlığı. */
  readonly look: number
  readonly eye: readonly [number, number, number]
  readonly zoom: number
  /** Altındaki yumuşak kararmalar: `[x, z, en, boy]`. */
  readonly shades: readonly (readonly [number, number, number, number])[]
  /** Gölgenin ortadan uzanabildiği kadarı. */
  readonly reach?: number
}

/**
 * Dükkân görselleri için masadakiyle aynı ışık. Tek WebGL bağlamı bütün ürünleri sırayla çizer,
 * tarayıcının bağlam sınırı ürün sayısına takılmaz.
 */
export function createStudio(anisotropy = 8) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const environment = studioEnvironment(renderer)
  const dark: Texture = shadowTexture(0)
  const shadeMaterial = new MeshBasicMaterial({ color: '#020807', map: dark, transparent: true, opacity: 0.6, depthWrite: false })
  const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2)

  return {
    anisotropy,
    environment: environment.texture,
    shoot(canvas: HTMLCanvasElement, { objects, look, eye, zoom, shades, reach = 3 }: Shot) {
      const [width, height] = [canvas.clientWidth * 2, canvas.clientHeight * 2]
      renderer.setPixelRatio(1)
      renderer.setSize(width, height, false)
      const scene = new Scene()
      scene.environment = environment.texture
      scene.environmentIntensity = 0.85
      const key = new DirectionalLight('#fff0da', 3)
      key.position.set(-8, 15, 4)
      key.castShadow = true
      key.shadow.mapSize.set(1024, 1024)
      key.shadow.radius = 3
      key.shadow.normalBias = 0.012
      Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 4, far: 30 })
      scene.add(key, new AmbientLight('#cfe0e0', 0.35), ...objects)
      for (const [x, z, w, d] of shades) {
        const shade = new Mesh(plane, shadeMaterial)
        shade.position.set(x, -0.01, z)
        shade.scale.set(w, 1, d)
        scene.add(shade)
      }
      const camera = new PerspectiveCamera(15, width / height, 1, 60)
      camera.position.set(...eye)
      camera.lookAt(0, look, 0)
      camera.zoom = zoom
      camera.updateProjectionMatrix()
      renderer.render(scene, camera)
      canvas.width = width
      canvas.height = height
      canvas.getContext('2d')!.drawImage(renderer.domElement, 0, 0)
      key.shadow.dispose()
    },
    dispose() {
      environment.dispose()
      dark.dispose()
      shadeMaterial.dispose()
      plane.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
export type Studio = ReturnType<typeof createStudio>
