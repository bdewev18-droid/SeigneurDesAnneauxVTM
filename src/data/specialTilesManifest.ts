// Auto-generated special dark-border subterranean tiles, open passage arrows, default Darkness & default Difficult Terrain flags
export interface SpecialTileInfo {
  /** True for subterranean black-border tiles where entry/exit is restricted to arrow passages */
  isDarkBorder: boolean;
  /** True when the tile has the printed Darkness (Ténèbres) symbol by default */
  defaultDarkness: boolean;
  /** True when the tile has the printed Difficult Terrain (Sol accidenté) symbol by default */
  defaultDifficult?: boolean;
  /** Indices into BUILTIN_TILE_ASSETS[key].edges that have an open white passage + arrow */
  openEdges: number[];
}

export const SPECIAL_TILES_MANIFEST: Record<string, SpecialTileInfo> = {
  "102B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      2,
      6,
      9,
      11,
      13
    ]
  },
  "204B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      3,
      6,
      11,
      20
    ]
  },
  "207B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      2,
      13
    ]
  },
  "208B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      15,
      22,
      23,
      24
    ]
  },
  "210B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      6,
      9,
      12,
      15,
      20,
      21,
      23
    ]
  },
  "211B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      3,
      5,
      8,
      11,
      13,
      15,
      17,
      22,
      24,
      27
    ]
  },
  "212B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      5,
      7,
      10,
      13,
      18,
      21
    ]
  },
  "213B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      1,
      2,
      5,
      11,
      12,
      17,
      19
    ]
  },
  "214B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "defaultDifficult": true,
    "openEdges": [
      2,
      3,
      6,
      7,
      9,
      10,
      11,
      12,
      13,
      14,
      18,
      20,
      21,
      23
    ]
  },
  "215B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      0,
      2,
      6,
      11,
      13,
      20
    ]
  },
  "216B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      4,
      6,
      9,
      12,
      17,
      19
    ]
  },
  "217B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      2,
      5,
      6,
      13,
      14,
      15,
      18,
      21,
      23
    ]
  },
  "303B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      6,
      13,
      20,
      27
    ]
  },
  "306B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      1,
      4,
      6,
      15,
      20
    ]
  },
  "307B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      3,
      8,
      10,
      18,
      20,
      22,
      24,
      27
    ]
  },
  "309B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      1,
      3,
      4,
      8,
      10,
      14,
      16,
      19,
      22,
      24,
      26,
      29
    ]
  },
  "310B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      1,
      3,
      6,
      8,
      11,
      14,
      17,
      20,
      25
    ]
  },
  "312B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      0,
      1,
      5,
      7,
      11,
      14,
      15,
      19,
      20,
      21,
      22
    ]
  },
  "401B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      4,
      6,
      8,
      13,
      20,
      26,
      28,
      30
    ]
  },
  "402B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      7,
      10,
      12,
      16,
      17,
      21,
      22,
      27,
      30,
      31,
      33
    ]
  },
  // Verified outdoor tiles with printed Difficult Terrain (Sol accidenté)
  "210A": { "isDarkBorder": false, "defaultDarkness": false, "defaultDifficult": true, "openEdges": [] },
  "214A": { "isDarkBorder": false, "defaultDarkness": false, "defaultDifficult": true, "openEdges": [] },
  "220A": { "isDarkBorder": false, "defaultDarkness": false, "defaultDifficult": true, "openEdges": [] },
  "220B": { "isDarkBorder": false, "defaultDarkness": false, "defaultDifficult": true, "openEdges": [] },
  "311A": { "isDarkBorder": false, "defaultDarkness": false, "defaultDifficult": true, "openEdges": [] },
  "313A": { "isDarkBorder": false, "defaultDarkness": false, "defaultDifficult": true, "openEdges": [] },
  "313B": { "isDarkBorder": false, "defaultDarkness": false, "defaultDifficult": true, "openEdges": [] },
  "401A": { "isDarkBorder": false, "defaultDarkness": false, "defaultDifficult": true, "openEdges": [] },
  "402A": { "isDarkBorder": false, "defaultDarkness": false, "defaultDifficult": true, "openEdges": [] },
  // Verified outdoor/mixed tiles with printed Darkness (Ténèbres)
  "212A": { "isDarkBorder": false, "defaultDarkness": true, "openEdges": [] },
  "215A": { "isDarkBorder": false, "defaultDarkness": true, "openEdges": [] },
  "216A": { "isDarkBorder": false, "defaultDarkness": true, "openEdges": [] },
  "219A": { "isDarkBorder": false, "defaultDarkness": true, "openEdges": [] },
  "221A": { "isDarkBorder": false, "defaultDarkness": true, "openEdges": [] },
  "310A": { "isDarkBorder": false, "defaultDarkness": true, "openEdges": [] },
  "311B": { "isDarkBorder": false, "defaultDarkness": true, "openEdges": [] }
};
