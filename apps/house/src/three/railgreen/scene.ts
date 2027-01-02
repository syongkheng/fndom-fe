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
  /** what lies over the box (buttons, a card): words keep out from under it */
  covered(): DOMRect[]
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

/** Where a block number may stand, in its own widths and heights from its roof: nearest first, up before down. */
const STEPS: [number, number][] = [-3, -2.5, -2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2]
  .flatMap((y) =>
    [-2, -1.5, -1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1, 1.5, 2].map((x): [number, number] => [
      x,
      y,
    ]),
  )
  .sort(([ax, ay], [bx, by]) => {
    const far = (x: number, y: number) => Math.hypot(x * 1.6, y) + (y > 0 ? 0.5 : 0)
    return far(ax, ay) - far(bx, by)
  })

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
    pairs
      .slice(1)
      .flatMap((_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2]),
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
  const edgeMaterial = new THREE.LineBasicMaterial({
    color: 0x2a1c16,
    transparent: true,
    opacity: 0.45,
  })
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
  const tag = (className: string, text: string, at: THREE.Vector3) => {
    const element = document.createElement('div')
    element.className = className
    element.textContent = text
    const object = new CSS2DObject(element)
    object.position.copy(at)
    scene.add(object)
    return object
  }
  // a block's number stands on its roof, or steps aside on screen until it is clear of the others
  const numbers = data.blocks.map((block) => {
    const [x, z] = average(block.stacks.map((s): SitePoint => [s.x, s.y]))
    const roof = new THREE.Vector3(x, block.storeys * FLOOR_HEIGHT + 9, z)
    const object = tag('site-block-label', block.id, roof)
    object.renderOrder = 1 // block numbers are stacked over the other words
    return object
  })

  /** A name may stand anywhere along what it names: it takes the first free place. */
  interface Word {
    object: CSS2DObject
    places: THREE.Vector3[]
  }
  const name = (spots: SitePoint[], y: number): Word => {
    const places = spots.map(([x, z]) => new THREE.Vector3(x, y, z))
    return { object: tag('site-name-label', '', places[0]), places }
  }
  const mix = (a: SitePoint, b: SitePoint, f: number): SitePoint => [
    a[0] + (b[0] - a[0]) * f,
    a[1] + (b[1] - a[1]) * f,
  ]
  const [west, east] = [data.context.canal.slice(0, 2), data.context.canal.slice(2).reverse()]
  const canalName = name(
    [0.5, 0.65, 0.35, 0.8, 0.2].map((f) =>
      average([mix(west[0], west[1], f), mix(east[0], east[1], f)]),
    ),
    1,
  )
  const course = data.context.road
  const roadName = name(
    [1, 0, 3, 2, 4].map((i) => average([course[i], course[i + 1]])),
    1,
  )
  const carParkNames = data.context.carParks.map((points) => {
    const [a, b, c, d] = points
    const [near, far] = [average([a, b]), average([c, d])]
    return name(
      [0.5, 0.75, 0.25, 0.9, 0.1, 0.62, 0.38, 1, 0].map((f) => mix(near, far, f)),
      CAR_PARK_HEIGHT + 2,
    )
  })
  const names = [roadName, canalName, ...carParkNames]

  const projected = new THREE.Vector3()
  /** Where a point of the scene lands in the box, in pixels. */
  function screen(point: THREE.Vector3): [number, number] {
    projected.copy(point).project(camera)
    return [
      ((projected.x + 1) / 2) * container.clientWidth,
      ((1 - projected.y) / 2) * container.clientHeight,
    ]
  }

  /**
   * The room a word takes on screen if it stands at `point`, shifted by so many pixels, or null where it
   * would be cut off.
   */
  function room(point: THREE.Vector3, object: CSS2DObject, dx = 0, dy = 0) {
    const [left, top] = screen(point)
    const x = left + dx
    const y = top + dy
    const halfW = object.element.offsetWidth / 2 + 3
    const halfH = object.element.offsetHeight / 2 + 1
    const box = { left: x - halfW, right: x + halfW, top: y - halfH, bottom: y + halfH }
    const inside =
      box.left >= 0 &&
      box.top >= 0 &&
      box.right <= container.clientWidth &&
      box.bottom <= container.clientHeight
    return inside && projected.z < 1 ? box : null
  }

  /** Keeps the words off one another; one with nowhere free to go is left out. */
  function placeWords() {
    const box = container.getBoundingClientRect()
    const taken: NonNullable<ReturnType<typeof room>>[] = events.covered().map((r) => ({
      left: r.left - box.left,
      right: r.right - box.left,
      top: r.top - box.top,
      bottom: r.bottom - box.top,
    }))
    /** Takes that room if it is free. */
    const claim = (box: ReturnType<typeof room>) => {
      const free =
        !!box &&
        !taken.some(
          (t) =>
            box.left < t.right && t.left < box.right && box.top < t.bottom && t.top < box.bottom,
        )
      if (free) taken.push(box)
      return free
    }
    const roofs = numbers.map((number) => screen(number.position))
    numbers.forEach((number, i) => {
      const { offsetWidth: w, offsetHeight: h } = number.element
      const shift = ([x, y]: [number, number]): [number, number] => [x * (w + 6), y * (h + 2)]
      const [left, top] = roofs[i]
      /** Whether a number so shifted still stands nearer its own roof than any other block's. */
      const own = ([dx, dy]: [number, number]) =>
        roofs.every(
          ([x, y], j) => j === i || Math.hypot(left + dx - x, top + dy - y) > Math.hypot(dx, dy),
        )
      const free = (step: [number, number]) => claim(room(number.position, number, ...shift(step)))
      // where no free place is its own, any free place beats leaving the block unnamed
      const step = STEPS.find((s) => own(shift(s)) && free(s)) ?? STEPS.find(free)
      // the pivot shifts the tag on screen and leaves it where it is in the scene
      const [dx, dy] = shift(step ?? [0, 0])
      number.center.set(0.5 - dx / (w || 1), 0.5 - dy / (h || 1))
      // off the edge of the view it is simply cut off; crowded out of every place it is hidden
      number.visible = !!step || !room(number.position, number)
    })
    for (const name of names) {
      const free = name.places.find((place) => claim(room(place, name.object)))
      if (free) name.object.position.copy(free)
      name.object.visible = !!free
    }
  }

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
    for (const object of [...numbers, ...names.map((n) => n.object)]) object.visible = true
    labelRenderer.render(scene, camera) // puts every word on the page, so that it can be measured
    placeWords()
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
    const back = new THREE.Vector3(
      -Math.sin(h) * Math.cos(e),
      Math.sin(e),
      Math.cos(h) * Math.cos(e),
    )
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
    camera.position
      .copy(target)
      .addScaledVector(back, Math.min(distance * 1.04, controls.maxDistance))
    controls.update()
    requestDraw()
  }

  // a wide box shows the strip of blocks running across it; a tall one looks down its length
  const home = () => (camera.aspect >= 1 ? fit(20, HOME_ELEVATION) : fit(135, LONGWAYS_ELEVATION))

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
    setNames(words) {
      canalName.object.element.textContent = words.canal
      roadName.object.element.textContent = words.road
      for (const { object } of carParkNames) object.element.textContent = words.carPark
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
