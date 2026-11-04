// Stamp shapes a merchant can choose in the « Icônes tampons » step: our own geometric set,
// drawn on a 100 × 100 grid and filled with the shape colour. The real Apple Wallet pass draws
// the same SVG (server/src/lib/fidelite/stampShapes.ts is a copy, checked by a server test).

export const STAMP_SHAPES = {
  circle: { label: "Cercle", svg: "<circle cx=\"50\" cy=\"50\" r=\"50\"/>" },
  rounded: { label: "Arrondi", svg: "<rect width=\"100\" height=\"100\" rx=\"30\"/>" },
  square: { label: "Carré", svg: "<rect width=\"100\" height=\"100\" rx=\"10\"/>" },
  star: { label: "Étoile", svg: "<polygon points=\"50,1 64.1,33.6 99.5,36.9 72.8,60.4 80.6,95.1 50,77 19.4,95.1 27.2,60.4 0.5,36.9 35.9,33.6\"/>" },
  heart: { label: "Cœur", svg: "<path d=\"M50 94C20 72 2 55 2 33A23 23 0 0 1 50 22A23 23 0 0 1 98 33C98 55 80 72 50 94Z\"/>" },
  clover: { label: "Trèfle", svg: "<circle cx=\"50\" cy=\"25\" r=\"25\"/><circle cx=\"75\" cy=\"50\" r=\"25\"/><circle cx=\"50\" cy=\"75\" r=\"25\"/><circle cx=\"25\" cy=\"50\" r=\"25\"/><circle cx=\"50\" cy=\"50\" r=\"22\"/>" },
  bubbles: { label: "Bulles", svg: "<circle cx=\"25\" cy=\"25\" r=\"25\"/><circle cx=\"75\" cy=\"25\" r=\"25\"/><circle cx=\"25\" cy=\"75\" r=\"25\"/><circle cx=\"75\" cy=\"75\" r=\"25\"/>" },
  flower: { label: "Fleur", svg: "<circle cx=\"50\" cy=\"18\" r=\"17\"/><circle cx=\"72.6\" cy=\"27.4\" r=\"17\"/><circle cx=\"82\" cy=\"50\" r=\"17\"/><circle cx=\"72.6\" cy=\"72.6\" r=\"17\"/><circle cx=\"50\" cy=\"82\" r=\"17\"/><circle cx=\"27.4\" cy=\"72.6\" r=\"17\"/><circle cx=\"18\" cy=\"50\" r=\"17\"/><circle cx=\"27.4\" cy=\"27.4\" r=\"17\"/><circle cx=\"50\" cy=\"50\" r=\"30\"/>" },
  scallop: { label: "Rosace", svg: "<circle cx=\"50\" cy=\"50\" r=\"38\"/><circle cx=\"50\" cy=\"11\" r=\"11\"/><circle cx=\"64.9\" cy=\"14\" r=\"11\"/><circle cx=\"77.6\" cy=\"22.4\" r=\"11\"/><circle cx=\"86\" cy=\"35.1\" r=\"11\"/><circle cx=\"89\" cy=\"50\" r=\"11\"/><circle cx=\"86\" cy=\"64.9\" r=\"11\"/><circle cx=\"77.6\" cy=\"77.6\" r=\"11\"/><circle cx=\"64.9\" cy=\"86\" r=\"11\"/><circle cx=\"50\" cy=\"89\" r=\"11\"/><circle cx=\"35.1\" cy=\"86\" r=\"11\"/><circle cx=\"22.4\" cy=\"77.6\" r=\"11\"/><circle cx=\"14\" cy=\"64.9\" r=\"11\"/><circle cx=\"11\" cy=\"50\" r=\"11\"/><circle cx=\"14\" cy=\"35.1\" r=\"11\"/><circle cx=\"22.4\" cy=\"22.4\" r=\"11\"/><circle cx=\"35.1\" cy=\"14\" r=\"11\"/>" },
  ring: { label: "Anneau", svg: "<path fill-rule=\"evenodd\" d=\"M0 50a50 50 0 1 0 100 0a50 50 0 1 0 -100 0zM26 50a24 24 0 1 0 48 0a24 24 0 1 0 -48 0z\"/>" },
  target: { label: "Cible", svg: "<path fill-rule=\"evenodd\" d=\"M0 50a50 50 0 1 0 100 0a50 50 0 1 0 -100 0zM16 50a34 34 0 1 0 68 0a34 34 0 1 0 -68 0z\"/><circle cx=\"50\" cy=\"50\" r=\"20\"/>" },
  diamond: { label: "Losange", svg: "<rect x=\"15\" y=\"15\" width=\"70\" height=\"70\" rx=\"12\" transform=\"rotate(45 50 50)\"/>" },
  hexagon: { label: "Hexagone", svg: "<polygon points=\"100,50 75,93.3 25,93.3 0,50 25,6.7 75,6.7\"/>" },
  octagon: { label: "Octogone", svg: "<polygon points=\"98,69.9 69.9,98 30.1,98 2,69.9 2,30.1 30.1,2 69.9,2 98,30.1\"/>" },
  leaf: { label: "Feuille", svg: "<path d=\"M8 92C8 40 40 8 92 8C92 60 60 92 8 92Z\"/>" },
  arch: { label: "Arche", svg: "<path d=\"M10 100V45a40 40 0 0 1 80 0V100Z\"/>" },
  bowtie: { label: "Nœud", svg: "<path d=\"M0 12C0 4 8 0 15 4L50 30L85 4C92 0 100 4 100 12V88C100 96 92 100 85 96L50 70L15 96C8 100 0 96 0 88Z\"/>" },
  plus: { label: "Croix", svg: "<path d=\"M36 0h28a6 6 0 0 1 6 6v24h24a6 6 0 0 1 6 6v28a6 6 0 0 1-6 6H70v24a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6V70H6a6 6 0 0 1-6-6V36a6 6 0 0 1 6-6h24V6a6 6 0 0 1 6-6Z\"/>" },
  cross: { label: "Croix en X", svg: "<rect x=\"-8\" y=\"36\" width=\"116\" height=\"28\" rx=\"14\" transform=\"rotate(45 50 50)\"/><rect x=\"-8\" y=\"36\" width=\"116\" height=\"28\" rx=\"14\" transform=\"rotate(-45 50 50)\"/>" },
  checker: { label: "Damier", svg: "<rect x=\"0\" y=\"0\" width=\"33.4\" height=\"33.4\" rx=\"4\"/><rect x=\"66.6\" y=\"0\" width=\"33.4\" height=\"33.4\" rx=\"4\"/><rect x=\"33.3\" y=\"33.3\" width=\"33.4\" height=\"33.4\" rx=\"4\"/><rect x=\"0\" y=\"66.6\" width=\"33.4\" height=\"33.4\" rx=\"4\"/><rect x=\"66.6\" y=\"66.6\" width=\"33.4\" height=\"33.4\" rx=\"4\"/>" },
  quarters: { label: "Quartiers", svg: "<path d=\"M0 0H50A50 50 0 0 1 0 50Z\"/><path d=\"M100 0V50A50 50 0 0 1 50 0Z\"/><path d=\"M100 100H50A50 50 0 0 1 100 50Z\"/><path d=\"M0 100V50A50 50 0 0 1 50 100Z\"/>" },
  halves: { label: "Demi-lunes", svg: "<path d=\"M4 46a46 46 0 0 1 92 0Z\"/><path d=\"M96 54a46 46 0 0 1-92 0Z\"/>" },
  triangle: { label: "Triangle", svg: "<path d=\"M44 8a7 7 0 0 1 12 0l42 76a7 7 0 0 1-6 10H8a7 7 0 0 1-6-10Z\"/>" },
  shield: { label: "Écusson", svg: "<path d=\"M50 0L95 15V50C95 75 76 92 50 100C24 92 5 75 5 50V15Z\"/>" },
  sparkle: { label: "Étincelle", svg: "<path d=\"M50 0C54 30 70 46 100 50C70 54 54 70 50 100C46 70 30 54 0 50C30 46 46 30 50 0Z\"/>" },
  sun: { label: "Soleil", svg: "<circle cx=\"50\" cy=\"50\" r=\"30\"/><polygon points=\"100,50 79.3,43.8 79.3,56.2\"/><polygon points=\"93.3,75 78.5,59.3 72.3,70.1\"/><polygon points=\"75,93.3 70.1,72.3 59.3,78.5\"/><polygon points=\"50,100 56.2,79.3 43.8,79.3\"/><polygon points=\"25,93.3 40.7,78.5 29.9,72.3\"/><polygon points=\"6.7,75 27.7,70.1 21.5,59.3\"/><polygon points=\"0,50 20.7,56.2 20.7,43.8\"/><polygon points=\"6.7,25 21.5,40.7 27.7,29.9\"/><polygon points=\"25,6.7 29.9,27.7 40.7,21.5\"/><polygon points=\"50,0 43.8,20.7 56.2,20.7\"/><polygon points=\"75,6.7 59.3,21.5 70.1,27.7\"/><polygon points=\"93.3,25 72.3,29.9 78.5,40.7\"/>" },
  ticket: { label: "Ticket", svg: "<path d=\"M0 12A12 12 0 0 1 12 0H88A12 12 0 0 1 100 12V36A14 14 0 0 0 100 64V88A12 12 0 0 1 88 100H12A12 12 0 0 1 0 88V64A14 14 0 0 0 0 36Z\"/>" },
} satisfies Record<string, { label: string; svg: string }>;

export type StampShapeKey = keyof typeof STAMP_SHAPES;

/** Shape of the stamps; unknown keys (older or edited data) fall back to the circle. */
export const stampShape = (key: string) => STAMP_SHAPES[key as StampShapeKey] ?? STAMP_SHAPES.circle;
