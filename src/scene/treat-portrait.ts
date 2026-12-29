import {
  AmbientLight, DirectionalLight, Mesh, MeshBasicMaterial, NeutralToneMapping, PerspectiveCamera, PlaneGeometry, Scene, SRGBColorSpace, WebGLRenderer,
} from 'three'
import type { TreatId } from '@/shop'
import { studioEnvironment } from './environment'
import { shadowTexture } from './textures'
import { finishes, treatMaterials, treatParts } from './treat-models'

/** İkramların küçük resmi için tek model, masadakiyle aynı ışıkta. */
export function drawTreat(canvas: HTMLCanvasElement, id: TreatId, turn: number) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NeutralToneMapping
  renderer.setPixelRatio(2)
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
  const scene = new Scene()
  scene.environment = studioEnvironment(renderer).texture
  scene.environmentIntensity = 0.85
  const key = new DirectionalLight('#fff0da', 3)
  key.position.set(-8, 15, 4)
  scene.add(key, new AmbientLight('#cfe0e0', 0.35))
  const materials = treatMaterials()
  const parts = treatParts(id)
  let top = 0
  for (const finish of finishes) {
    const geometry = parts[finish]
    if (!geometry) continue
    geometry.computeBoundingBox()
    top = Math.max(top, geometry.boundingBox!.max.y)
    const mesh = new Mesh(geometry, materials[finish])
    mesh.rotation.y = turn
    if (finish === 'cam') mesh.renderOrder = 1
    scene.add(mesh)
  }
  const shade = new Mesh(new PlaneGeometry(2.9, 2.9).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#020807', map: shadowTexture(0), transparent: true, opacity: 0.6, depthWrite: false }))
  shade.position.y = -0.01
  scene.add(shade)
  const camera = new PerspectiveCamera(15, 1, 1, 40)
  camera.position.set(0, 9.4 + top / 2, 8.4)
  camera.lookAt(0, top * 0.42, 0)
  const zoom = top > 1.2 ? 1.05 : 1.28
  camera.zoom = zoom
  camera.updateProjectionMatrix()
  renderer.render(scene, camera)
  return () => { renderer.dispose(); renderer.forceContextLoss() }
}
