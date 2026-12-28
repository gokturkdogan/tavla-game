import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene, type WebGLRenderer, type WebGLRenderTarget } from 'three'

/** Yansımalar için küçük stüdyo: solda büyük yumuşak ışık, sağda düşük dolgu, arkada ince kenar ışığı. */
export function studioEnvironment(renderer: WebGLRenderer): WebGLRenderTarget {
  const scene = new Scene()
  const room = new Mesh(new BoxGeometry(40, 24, 40), new MeshBasicMaterial({ color: new Color(0.16, 0.15, 0.135), side: BackSide }))
  const panel = (width: number, height: number, tint: [number, number, number], at: [number, number, number]) => {
    const mesh = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ color: new Color(...tint) }))
    mesh.position.set(...at)
    mesh.lookAt(0, 0, 0)
    scene.add(mesh)
    return mesh
  }
  scene.add(room)
  const panels = [
    panel(14, 10, [7, 6.5, 5.7], [-11, 10, -7]),
    panel(8, 8, [1.1, 1.25, 1.35], [14, 7, 6]),
    panel(22, 1.2, [6, 6, 6], [4, 5, -17]),
  ]
  const generator = new PMREMGenerator(renderer)
  const target = generator.fromScene(scene, 0.025, 0.1, 60)
  generator.dispose()
  for (const mesh of [room, ...panels]) {
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
  return target
}
