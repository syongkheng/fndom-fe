import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js'
import { FLAT_FACTS } from '@/constants/railgreen/facts'
import type { FlatType, RailGreenData, SitePoint } from '@/interfaces/RailGreen.model'
import {
  average,
  FLOOR_HEIGHT,
  headingOfOrbit,
  ribbon,
  stackBox,
  sunDirection,
} from '@/utilities/siteModel'
import type { SunPosition } from '@/utilities/sun'
import { disposeTree } from '../house/buildPlan'

export interface StackKey {
  block: string
  unit: string
}

/** The words printed on the model, in the visitor's language. */
export interface SiteNames {
  canal: string
  road: string
  carPark: string
}

export type SiteView = 'reset' | 'top' | 'north'

export interface SiteScene {
  setTheme(dark: boolean): void
  setNames(names: SiteNames): void
  setSun(sun: SunPosition): void
  select(key: StackKey | null): void
  view(view: SiteView): void
  /** above 1 moves closer, below 1 further away */
  zoom(factor: number): void
  /** Full screen: the wheel and pinch zoom, and a finger drags any way. In the page they scroll it. */
  setExplore(on: boolean): void
  dispose(): void
}

export interface SiteEvents {
  pick(key: StackKey): void
  /** the compass bearing the camera looks along */
  heading(degrees: number): void
}

/** Car parks are only known as outlines, so their height is a guess. */
const CAR_PARK_HEIGHT = 14
const FIELD_OF_VIEW = 35
/** From above, a long lens keeps the tall blocks from leaning, so that it reads as a plan. */
const TOP_FIELD_OF_VIEW = 10
const HOME_ELEVATION = 42
/** Looking down the strip, a higher eye keeps one block's number off the next one's. */
const LONGWAYS_ELEVATION = 58
const SUN_DISTANCE = 900
const SHADOW_REACH = 380
/** Pixels kept clear round the blocks, where the buttons are. */
const FRAME_MARGIN = 56
/** A press that moves further than this is a drag, not a tap. */
const TAP_SLOP = 8

const COLOURS = {
  light: { sky: 0xfff7ec, ground: 0xeee5d4, canal: 0x7fb8e0, road: 0x9a9390, carPark: 0xbdb5ab },
  dark: { sky: 0x17120f, ground: 0x39322b, canal: 0x2f6690, road: 0x5c5652, carPark: 0x746c64 },
}

/** Throws where there is no WebGL 2. */
export function createSiteScene(
  container: HTMLElement,
  data: RailGreenData,
  events: SiteEvents,
): SiteScene {
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false // only the sun moves the shadows
  const canvas = renderer.domElement
  canvas.style.display = 'block'
  container.appendChild(canvas)

  const labelRenderer = new CSS2DRenderer()
  Object.assign(labelRenderer.domElement.style, {
    position: 'absolute',
    top: '0',
    left: '0',
    pointerEvents: 'none',
    zIndex: '0', // its own stacking context: labels must stay under the buttons
  })
  container.appendChild(labelRenderer.domElement)

  const scene = new THREE.Scene()
  const stacks = data.blocks.flatMap((block) => block.stacks.map((stack) => ({ block, stack })))
  const xs = stacks.map(({ stack }) => stack.x)
  const zs = stacks.map(({ stack }) => stack.y)
  const middle = new THREE.Vector3(
    (Math.min(...xs) + Math.max(...xs)) / 2,
    20,
    (Math.min(...zs) + Math.max(...zs)) / 2,
  )

  // ── ground and surroundings ──
  const lambert = () => new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
  const surface = { ground: lambert(), canal: lambert(), road: lambert(), carPark: lambert() }

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), surface.ground)
  ground.rotation.x = -Math.PI / 2
  ground.position.set(middle.x, 0, middle.z)
  ground.receiveShadow = true
  scene.add(ground)

  // a shape lives in XY: turned so that the data's y becomes the scene's z
  const shapeOf = (points: SitePoint[]) =>
    new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))

  const canal = new THREE.Mesh(
    new THREE.ShapeGeometry(shapeOf(data.context.canal)).rotateX(Math.PI / 2),
    surface.canal,
  )
  canal.position.y = 0.3
  canal.receiveShadow = true
  scene.add(canal)

  const pairs = ribbon(data.context.road, data.context.roadWidth)
  const roadGeometry = new THREE.BufferGeometry()
  roadGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      pairs.flatMap(([left, right]) => [left[0], 0.4, left[1], right[0], 0.4, right[1]]),
      3,
    ),
  )
  roadGeometry.setIndex(
    pairs.slice(1).flatMap((_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2]),
  )
  roadGeometry.computeVertexNormals()
  const road = new THREE.Mesh(roadGeometry, surface.road)
  road.receiveShadow = true
  scene.add(road)

  const pickables: THREE.Object3D[] = []
  for (const outline of data.context.carParks) {
    const geometry = new THREE.ExtrudeGeometry(shapeOf(outline), {
      depth: CAR_PARK_HEIGHT,
      bevelEnabled: false,
    })
      .rotateX(Math.PI / 2) // the extrusion now runs downwards from the ground
      .translate(0, CAR_PARK_HEIGHT, 0)
    const carPark = new THREE.Mesh(geometry, surface.carPark)
    carPark.castShadow = carPark.receiveShadow = true
    scene.add(carPark)
    pickables.push(carPark)
  }

  // ── the flats: one box per stack, sharing geometry and materials ──
  const box = new THREE.BoxGeometry(1, 1, 1)
  const edges = new THREE.EdgesGeometry(box)
  const types = Object.keys(FLAT_FACTS) as FlatType[]
  const materialOf = (type: FlatType, glow: number) =>
    new THREE.MeshLambertMaterial({
      color: FLAT_FACTS[type].colour,
      emissive: FLAT_FACTS[type].colour,
      emissiveIntensity: glow,
    })
  const plain = new Map(types.map((type) => [type, materialOf(type, 0.08)]))
  const picked = new Map(types.map((type) => [type, materialOf(type, 0.75)]))
  const edgeMaterial = new THREE.LineBasicMaterial({ color: 0x2a1c16, transparent: true, opacity: 0.45 })
  const windowMaterial = new THREE.LineBasicMaterial({ color: 0x10324c })
  const coreMaterial = new THREE.MeshLambertMaterial({ color: 0x8d8278 })

  /** A line per floor across the front face of a unit box: where the windows face. */
  const stripes = new Map<number, THREE.BufferGeometry>()
  const stripesFor = (floors: number) => {
    let geometry = stripes.get(floors)
    if (!geometry) {
      const points: THREE.Vector3[] = []
      for (let i = 0; i < floors; i++) {
        const y = (i + 0.5) / floors - 0.5
        points.push(new THREE.Vector3(-0.38, y, -0.52), new THREE.Vector3(0.38, y, -0.52))
      }
      geometry = new THREE.BufferGeometry().setFromPoints(points)
      stripes.set(floors, geometry)
    }
    return geometry
  }

  const meshes = new Map<string, THREE.Mesh>()
  const keyOf = ({ block, unit }: StackKey) => `${block}/${unit}`
  for (const { block, stack } of stacks) {
    const shape = stackBox(stack, data.footprint[stack.type])
    const [frontage, height, depth] = shape.size
    // a hair smaller than its slot, so that neighbours read as separate flats
    const mesh = new THREE.Mesh(box, plain.get(stack.type))
    mesh.scale.set(frontage * 0.96, height, depth * 0.96)
    mesh.position.set(...shape.position)
    mesh.rotation.y = shape.rotationY
    mesh.castShadow = mesh.receiveShadow = true
    mesh.userData = { key: { block: block.id, unit: stack.unit }, type: stack.type }
    mesh.add(
      new THREE.LineSegments(edges, edgeMaterial),
      new THREE.LineSegments(stripesFor(shape.floors), windowMaterial),
    )
    scene.add(mesh)
    pickables.push(mesh)
    meshes.set(keyOf({ block: block.id, unit: stack.unit }), mesh)

    // the void deck under the lowest flat
    const deck = (stack.floorFrom - 1) * FLOOR_HEIGHT
    const core = new THREE.Mesh(box, coreMaterial)
    core.scale.set(frontage * 0.4, deck, depth * 0.4)
    core.position.set(stack.x, deck / 2, stack.y)
    core.rotation.y = shape.rotationY
    core.castShadow = true
    scene.add(core)
  }

  // drawn through whatever is in front, so the chosen flat can always be found
  const outline = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color: 0xff2d12, depthTest: false }),
  )
  outline.renderOrder = 1
  outline.visible = false
  scene.add(outline)
  let chosen: THREE.Mesh | null = null

  // ── words ──
  const tag = (className: string, x: number, y: number, z: number, text = '', above = 0) => {
    const element = document.createElement('div')
    element.className = className
    element.textContent = text
    const object = new CSS2DObject(element)
    object.position.set(x, y, z)
    object.renderOrder = above // block numbers are stacked over the other words
    scene.add(object)
    return element
  }
  for (const block of data.blocks) {
    const [x, z] = average(block.stacks.map((s): SitePoint => [s.x, s.y]))
    tag('site-block-label', x, block.storeys * FLOOR_HEIGHT + 9, z, block.id, 1)
  }
  const [canalX, canalZ] = average(data.context.canal)
  const canalName = tag('site-name-label', canalX, 1, canalZ)
  // beside the northern blocks, where it has the road to itself
  const [roadX, roadZ] = average(data.context.road.slice(1, 3))
  const roadName = tag('site-name-label', roadX, 1, roadZ)
  const carParkNames = data.context.carParks.map((points) => {
    const [x, z] = average(points)
    return tag('site-name-label', x, CAR_PARK_HEIGHT + 2, z)
  })

  // ── light ──
  const skyLight = new THREE.HemisphereLight(0xffffff, 0x8d7b68, 1.6)
  const sunLight = new THREE.DirectionalLight(0xfff0d0, 2)
  sunLight.castShadow = true
  sunLight.shadow.mapSize.set(2048, 2048)
  sunLight.shadow.bias = -0.0002
  sunLight.shadow.normalBias = 0.8
  Object.assign(sunLight.shadow.camera, {
    left: -SHADOW_REACH,
    right: SHADOW_REACH,
    top: SHADOW_REACH,
    bottom: -SHADOW_REACH,
    near: SUN_DISTANCE - 500,
    far: SUN_DISTANCE + 500,
  })
  sunLight.target.position.set(middle.x, 0, middle.z)
  scene.add(skyLight, sunLight, sunLight.target)

  // ── camera ──
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 12_000)
  const controls = new OrbitControls(camera, canvas)
  controls.maxPolarAngle = Math.PI / 2 - 0.08 // never under the ground
  controls.minDistance = 60
  controls.maxDistance = 8000
  controls.screenSpacePanning = false
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }

  let frame = 0
  const draw = () => {
    frame = 0
    // the near plane follows the camera out: far away, a fixed one cannot tell the canal from the ground
    camera.near = Math.max(1, camera.position.distanceTo(controls.target) * 0.1)
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    labelRenderer.render(scene, camera)
  }
  const requestDraw = () => {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  controls.addEventListener('change', () => {
    events.heading(headingOfOrbit(controls.getAzimuthalAngle()))
    requestDraw()
  })
  /** Until the visitor moves the camera, it keeps the whole estate framed as the box changes. */
  let untouched = true
  controls.addEventListener('start', () => (untouched = false))

  /** Every block's corners, for framing. */
  const corners = stacks.flatMap(({ block, stack }) => {
    const [frontage, depth] = data.footprint[stack.type]
    const r = Math.hypot(frontage, depth) / 2
    return [0, block.storeys * FLOOR_HEIGHT + 12].flatMap((y) =>
      [
        [-r, -r],
        [r, -r],
        [-r, r],
        [r, r],
      ].map(([dx, dz]) => new THREE.Vector3(stack.x + dx, y, stack.y + dz)),
    )
  })

  /** Looks along `heading` from `elevation` degrees up, near enough to fill the view with the blocks. */
  function fit(heading: number, elevation: number, fov = FIELD_OF_VIEW) {
    camera.fov = fov
    camera.updateProjectionMatrix()
    const h = THREE.MathUtils.degToRad(heading)
    const e = THREE.MathUtils.degToRad(elevation)
    const back = new THREE.Vector3(-Math.sin(h) * Math.cos(e), Math.sin(e), Math.cos(h) * Math.cos(e))
    const right = new THREE.Vector3(Math.cos(h), 0, Math.sin(h))
    const up = new THREE.Vector3().crossVectors(back, right)
    const clear = (pixels: number) => Math.max(0.5, 1 - (2 * FRAME_MARGIN) / Math.max(1, pixels))
    const half = Math.tan(THREE.MathUtils.degToRad(fov) / 2)
    const tanV = half * clear(container.clientHeight)
    const tanH = half * camera.aspect * clear(container.clientWidth)

    // centre the blocks on screen, then back off until the outermost corner is inside
    const span = (axis: THREE.Vector3) => {
      const along = corners.map((c) => c.dot(axis))
      return (Math.min(...along) + Math.max(...along)) / 2 - middle.dot(axis)
    }
    const target = middle.clone().addScaledVector(right, span(right)).addScaledVector(up, span(up))
    const rel = new THREE.Vector3()
    let distance = controls.minDistance
    for (const corner of corners) {
      rel.subVectors(corner, target)
      const near = rel.dot(back)
      distance = Math.max(
        distance,
        near + Math.abs(rel.dot(right)) / tanH,
        near + Math.abs(rel.dot(up)) / tanV,
      )
    }
    controls.target.copy(target)
    camera.position.copy(target).addScaledVector(back, Math.min(distance * 1.04, controls.maxDistance))
    controls.update()
    requestDraw()
  }

  // a wide box shows the strip of blocks running across it; a tall one looks down its length
  const home = () =>
    camera.aspect >= 1 ? fit(20, HOME_ELEVATION) : fit(135, LONGWAYS_ELEVATION)

  function resize() {
    const width = Math.max(1, container.clientWidth)
    const height = Math.max(1, container.clientHeight)
    renderer.setSize(width, height)
    labelRenderer.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    if (untouched) home()
    else requestDraw()
  }

  // ── tapping a flat ──
  const raycaster = new THREE.Raycaster()
  let press: { x: number; y: number } | null = null
  const onDown = (e: PointerEvent) => {
    press = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null
  }
  const onUp = (e: PointerEvent) => {
    if (!press || !e.isPrimary) return
    const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y)
    press = null
    if (moved > TAP_SLOP) return
    const rect = canvas.getBoundingClientRect()
    const at = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((e.clientY - rect.top) / rect.height) * 2,
    )
    raycaster.setFromCamera(at, camera)
    const hit = raycaster.intersectObjects(pickables, false)[0]
    const key = hit?.object.userData.key as StackKey | undefined
    if (key) events.pick(key)
  }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)

  function setExplore(on: boolean) {
    controls.enableZoom = on // off, OrbitControls leaves the wheel to the page
    canvas.style.touchAction = on ? 'none' : 'pan-y'
  }

  setExplore(false)
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()
  events.heading(headingOfOrbit(controls.getAzimuthalAngle()))

  return {
    setExplore,
    setTheme(dark) {
      const colours = dark ? COLOURS.dark : COLOURS.light
      scene.background = new THREE.Color(colours.sky)
      surface.ground.color.set(colours.ground)
      surface.canal.color.set(colours.canal)
      surface.road.color.set(colours.road)
      surface.carPark.color.set(colours.carPark)
      requestDraw()
    },
    setNames(names) {
      canalName.textContent = names.canal
      roadName.textContent = names.road
      for (const element of carParkNames) element.textContent = names.carPark
      requestDraw()
    },
    setSun(sun) {
      const up = sun.altitude > 0
      sunLight.visible = up
      skyLight.intensity = up ? 1.6 : 0.7
      if (up) {
        sunLight.position
          .set(...sunDirection(sun))
          .multiplyScalar(SUN_DISTANCE)
          .add(sunLight.target.position)
      }
      renderer.shadowMap.needsUpdate = true
      requestDraw()
    },
    select(key) {
      if (chosen) chosen.material = plain.get(chosen.userData.type)!
      chosen = (key && meshes.get(keyOf(key))) || null
      outline.visible = !!chosen
      if (chosen) {
        chosen.material = picked.get(chosen.userData.type)!
        outline.position.copy(chosen.position)
        outline.rotation.copy(chosen.rotation)
        outline.scale.copy(chosen.scale).addScalar(1.2)
      }
      requestDraw()
    },
    view(name) {
      if (name === 'reset') {
        untouched = true
        home()
        return
      }
      untouched = false
      if (name === 'top') fit(0, 89.9, TOP_FIELD_OF_VIEW)
      else {
        // turn to north where you are: same distance, same tilt
        const offset = camera.position.clone().sub(controls.target)
        const spherical = new THREE.Spherical().setFromVector3(offset)
        spherical.theta = 0
        camera.position.copy(controls.target).add(offset.setFromSpherical(spherical))
        controls.update()
        requestDraw()
      }
    },
    zoom(factor) {
      untouched = false
      const offset = camera.position.clone().sub(controls.target)
      const length = THREE.MathUtils.clamp(
        offset.length() / factor,
        controls.minDistance,
        controls.maxDistance,
      )
      camera.position.copy(controls.target).add(offset.setLength(length))
      controls.update()
      requestDraw()
    },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      controls.dispose()
      disposeTree(scene)
      for (const material of [...plain.values(), ...picked.values()]) material.dispose()
      sunLight.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss() // coming back to the page makes a new one, and browsers allow few
      canvas.remove()
      labelRenderer.domElement.remove()
    },
  }
}
