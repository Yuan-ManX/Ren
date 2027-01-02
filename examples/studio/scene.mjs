import * as THREE from '/node_modules/three/build/three.module.min.js'
import { updateLight } from '../handoff/bind.mjs'

// A ribbed, twisted loop. All transforms derive from absolute time so a scrub
// or a reverse seek reproduces the same view without replaying previous frames.
export function scene(canvas) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, preserveDrawingBuffer: true})
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.18
  const world = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
  camera.position.z = 3
  const key = new THREE.PointLight()
  key.position.set(-0.34, 0.18, 0.53)
  world.add(key)
  function softbox(color, intensity, x, y, z) {
    const fill = new THREE.DirectionalLight(color, intensity)
    fill.position.set(x, y, z)
    world.add(fill)
  }
  softbox(0xffede0, 1.35, 0.2, 1, 0.15)
  softbox(0x93b7ff, 2.3, 1, 0.4, -0.25)
  softbox(0xff9276, 1.8, -0.7, -0.6, -0.6)
  world.add(new THREE.HemisphereLight(0xbcd4ff, 0x725570, 0.26))

  const count = 186
  const material = new THREE.MeshStandardMaterial({roughness: 0.32, metalness: 0.32, vertexColors: true})
  const plate = new THREE.SphereGeometry(1, 56, 20)
  // Exposed edges catch the light. Attenuate the recessed surface near
  // the axis of each plate to approximate occlusion by its neighbours.
  const position = plate.getAttribute('position')
  const colors = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3)
  for (let i = 0; i < position.count; i++) {
    const edge = 1 - Math.abs(position.getY(i))
    const shade = 0.075 + 0.925 * edge * edge
    colors.setXYZ(i, shade, shade, shade)
  }
  plate.setAttribute('color', colors)
  const plates = new THREE.InstancedMesh(plate, material, count)
  plates.frustumCulled = false
  world.add(plates)
  const a = new THREE.Vector3(), b = a.clone(), axis = a.clone(), normal = a.clone(), side = a.clone()
  const matrix = new THREE.Matrix4(), scale = new THREE.Vector3()
  const {sin, cos, PI} = Math
  function curve(out, u, phase) {
    const r = 1 + 0.09 * cos(3*u - phase)
    return out.set(0.335*r*cos(u), 0.21*r*sin(u), 0.176*sin(2*u + 0.3 + phase))
  }
  let pitch = 0, yaw = 0
  function form(t) {
    const phase = t / 6 * PI * 2
    plates.rotation.set(-0.31 + pitch, -0.28 + yaw, 0.27)
    for (let i = 0; i < count; i++) {
      const u = i / count * PI * 2
      curve(a, u, phase)
      curve(b, u + 0.001, phase)
      axis.subVectors(b, a).normalize()
      normal.set(cos(u), sin(u), 0)
      side.crossVectors(normal, axis).normalize()
      normal.crossVectors(axis, side).normalize()
      normal.applyAxisAngle(axis, 1.5*u + phase + 0.5)
      side.crossVectors(normal, axis)
      matrix.makeBasis(normal, axis, side)
      scale.set(0.16 + 0.038*cos(3*u + phase), 0.0046, 0.067 + 0.017*sin(4*u + phase))
      matrix.scale(scale).setPosition(a)
      plates.setMatrixAt(i, matrix)
    }
    plates.instanceMatrix.needsUpdate = true
  }
  function size() {
    const {clientWidth: w, clientHeight: h} = canvas
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(w, h, false)
    const zoom = Math.max(w < 600 ? 0.56 : 0.515, 0.565 * h / w)
    camera.top = zoom
    camera.bottom = -zoom
    camera.right = zoom * w / h
    camera.left = -camera.right
    camera.updateProjectionMatrix()
  }
  return {
    size,
    rotate(dx, dy) { pitch += dy * 0.008; yaw += dx * 0.008 },
    reset() { pitch = yaw = 0 },
    draw(lamp, seconds, tint) {
      form(seconds)
      key.color.set(tint)
      updateLight(key, lamp, seconds)
      renderer.render(world, camera)
    }
  }
}
