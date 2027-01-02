import * as THREE from 'three'
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js'
import type { Point } from '@/constants/houseplan/floorplan'
import { centroid } from '@/utilities/polygon'
import { disposeTree } from './buildPlan'

export interface InsightDrawing {
  /** wedges of the floor, tinted as favoured or not, each with its name */
  sectors: { polygon: Point[]; good: boolean; label: string }[]
  /** sunlit parts of the floor */
  sun: Point[][]
  /** towards north on the plan, with the word to print */
  north: { direction: Point; label: string } | null
}

export interface InsightLayer {
  show(drawing: InsightDrawing): void
  /** Runs `take` with the drawing put away: a picture of the plan to save or print leaves it out. */
  without<T>(take: () => T): T
  dispose(): void
}

/** Just above the floor: sectors under sunlight, both under the furniture. */
const SECTOR_Y = 0.004
const SUN_Y = 0.008
/** The notch beside the bathrooms, outside the flat: nothing is drawn there otherwise. */
const NORTH_AT: Point = [14.2, 6.0]

/** What the feng shui and sun panel draws on the floor. `parent` is in plan coordinates. */
export function createInsightLayer(parent: THREE.Group, onChange: () => void): InsightLayer {
  const group = new THREE.Group()
  parent.add(group)

  const flat = (polygon: Point[], color: number, opacity: number, y: number) => {
    // the shape lives in XY; turned so that plan y becomes world Z
    const geometry = new THREE.ShapeGeometry(
      new THREE.Shape(polygon.map(([x, z]) => new THREE.Vector2(x, z))),
    ).rotateX(Math.PI / 2)
    const material = new THREE.MeshBasicMaterial({
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.y = y
    return mesh
  }

  const line = (points: Point[], color: number, y: number) =>
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points.map(([x, z]) => new THREE.Vector3(x, y, z))),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.8 }),
    )

  const label = (text: string, className: string, [x, z]: Point) => {
    const element = document.createElement('div')
    element.className = className
    element.textContent = text
    const object = new CSS2DObject(element)
    object.position.set(x, 0.05, z)
    return object
  }

  function clear() {
    for (const child of [...group.children]) {
      group.remove(child) // a label leaves the page with it
      disposeTree(child)
    }
  }

  function drawNorth([dx, dy]: Point, text: string) {
    const [x, y] = NORTH_AT
    const tip: Point = [x + dx * 0.55, y + dy * 0.55]
    const tail: Point = [x - dx * 0.45, y - dy * 0.45]
    const barb = (side: 1 | -1): Point => [
      tip[0] - dx * 0.25 - dy * 0.14 * side,
      tip[1] - dy * 0.25 + dx * 0.14 * side,
    ]
    group.add(line([tail, tip], 0xe8452c, 0.02), line([barb(1), tip, barb(-1)], 0xe8452c, 0.02))
    group.add(label(text, 'north-label', [x + dx * 0.85, y + dy * 0.85]))
  }

  return {
    show({ sectors, sun, north }) {
      clear()
      for (const s of sectors) {
        if (s.polygon.length < 3) continue
        const color = s.good ? 0x2e9e5b : 0x8a7f78
        group.add(flat(s.polygon, color, s.good ? 0.28 : 0.2, SECTOR_Y))
        group.add(line([...s.polygon, s.polygon[0]], color, SECTOR_Y))
        group.add(label(s.label, `sector-label ${s.good ? 'is-good' : ''}`, centroid(s.polygon)))
      }
      for (const polygon of sun) group.add(flat(polygon, 0xffb000, 0.55, SUN_Y))
      if (north) drawNorth(north.direction, north.label)
      onChange()
    },
    without(take) {
      group.visible = false
      try {
        return take()
      } finally {
        group.visible = true
        onChange()
      }
    },
    dispose() {
      clear()
      parent.remove(group)
    },
  }
}
