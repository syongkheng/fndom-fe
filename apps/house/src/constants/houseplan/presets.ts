import { catalogue, type PlacedItem } from './furniture'

let n = 0

/** A catalogue piece at plan metres (x, y = centre), rot clockwise degrees: 0 back to north wall, 90 east, 180 south, 270 west. */
function p(catalogId: string, x: number, y: number, rot = 0): PlacedItem {
  const src = catalogue.find((c) => c.id === catalogId)
  if (!src) throw new Error(`unknown catalogue id ${catalogId}`)
  return { uid: `preset-${++n}`, catalogId, name: src.name, w: src.w, d: src.d, h: src.h, category: src.category, x, y, rot }
}

/** Furnished HDB 5-room for two: main bedroom, gaming room, closet room, study nook, living/dining. */
export const couplesHome: { version: 1; plan: string; items: PlacedItem[]; custom: [] } = {
  version: 1,
  plan: 'HDB 5-room',
  custom: [],
  items: [
    // Main bedroom: headboard on the solid outer wall, away from both windows and the bathroom doors
    p('king', 14.1, 3.425, 180),
    p('bedside', 12.95, 4.15, 180),
    p('wardrobe', 12.2, 2.35, 270),
    // Bedroom 2 - gaming room: desks on the side wall, so the window stays clear
    p('desk', 11.4, 1.0, 90),
    p('desk', 11.4, 2.25, 90),
    p('armchair', 10.6, 1.0, 270),
    p('armchair', 10.6, 2.25, 270),
    p('bookshelf', 9.05, 1.5, 270),
    // Bedroom 3 - closet / dressing room
    p('shoe', 6.08, 0.65, 270),
    p('wardrobe', 6.2, 2.3, 270),
    p('wardrobe', 8.4, 1.8, 90),
    // Study nook
    p('desk', 5.4, 1.4, 90),
    p('bookshelf', 5.55, 2.55, 90),
    // Living / dining
    p('tvc', 3.15, 2.6, 90),
    p('sofaL', 0.9, 2.6, 270),
    p('coffee', 2.2, 2.6, 90),
    p('dine6', 3.4, 5.8, 0),
    // Entry, kitchen, yard
    p('shoe', 3.95, 7.45, 180),
    p('fridge', 5.05, 6.5, 0),
    p('washer', 9.6, 8.55, 180),
  ],
}
