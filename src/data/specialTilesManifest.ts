// Auto-generated special dark-border subterranean tiles, open passage arrows, per-zone Darkness & per-zone Difficult Terrain flags
import type { PlacedTile, TileZoneEffect } from '../types/game';

export interface ZoneSpot {
  /** Normalized 0..1 position across the tile width */
  u: number;
  /** Normalized 0..1 position across the tile height */
  v: number;
}

export interface SpecialTileInfo {
  /** True for subterranean black-border tiles where entry/exit is restricted to arrow passages */
  isDarkBorder: boolean;
  /** True when the tile has at least one printed Darkness (Ténèbres) zone by default */
  defaultDarkness: boolean;
  /** Exact normalized (u, v) positions of printed Darkness zones on this tile */
  defaultDarknessZones?: ZoneSpot[];
  /** True when the tile has at least one printed Difficult Terrain (Sol accidenté) zone by default */
  defaultDifficult?: boolean;
  /** Exact normalized (u, v) positions of printed Difficult Terrain zones on this tile */
  defaultDifficultZones?: ZoneSpot[];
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.133,
        "v": 0.653
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.45,
        "v": 0.078
      },
      {
        "u": 0.178,
        "v": 0.73
      }
    ]
  },
  "207B": {
    "isDarkBorder": true,
    "defaultDarkness": true,
    "openEdges": [
      2,
      13
    ],
    "defaultDarknessZones": [
      {
        "u": 0.767,
        "v": 0.406
      },
      {
        "u": 0.048,
        "v": 0.763
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.079,
        "v": 0.564
      },
      {
        "u": 0.538,
        "v": 0.571
      }
    ]
  },
  "210A": {
    "isDarkBorder": false,
    "defaultDarkness": false,
    "defaultDifficult": true,
    "openEdges": [],
    "defaultDifficultZones": [
      {
        "u": 0.356,
        "v": 0.765
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.814,
        "v": 0.408
      },
      {
        "u": 0.231,
        "v": 0.363
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.769,
        "v": 0.3
      },
      {
        "u": 0.409,
        "v": 0.511
      }
    ]
  },
  "212A": {
    "isDarkBorder": false,
    "defaultDarkness": true,
    "openEdges": [],
    "defaultDarknessZones": [
      {
        "u": 0.939,
        "v": 0.337
      },
      {
        "u": 0.431,
        "v": 0.758
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.287,
        "v": 0.186
      },
      {
        "u": 0.771,
        "v": 0.411
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.701,
        "v": 0.797
      },
      {
        "u": 0.331,
        "v": 0.16
      }
    ]
  },
  "214A": {
    "isDarkBorder": false,
    "defaultDarkness": false,
    "defaultDifficult": true,
    "openEdges": [],
    "defaultDifficultZones": [
      {
        "u": 0.545,
        "v": 0.37
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.815,
        "v": 0.199
      }
    ],
    "defaultDifficultZones": [
      {
        "u": 0.355,
        "v": 0.788
      }
    ]
  },
  "215A": {
    "isDarkBorder": false,
    "defaultDarkness": true,
    "openEdges": [],
    "defaultDarknessZones": [
      {
        "u": 0.688,
        "v": 0.245
      },
      {
        "u": 0.284,
        "v": 0.8
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.128,
        "v": 0.63
      },
      {
        "u": 0.71,
        "v": 0.517
      }
    ]
  },
  "216A": {
    "isDarkBorder": false,
    "defaultDarkness": true,
    "openEdges": [],
    "defaultDarknessZones": [
      {
        "u": 0.866,
        "v": 0.54
      },
      {
        "u": 0.287,
        "v": 0.642
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.774,
        "v": 0.601
      },
      {
        "u": 0.125,
        "v": 0.471
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.758,
        "v": 0.174
      },
      {
        "u": 0.067,
        "v": 0.645
      }
    ]
  },
  "218B": {
    "isDarkBorder": false,
    "defaultDarkness": true,
    "openEdges": [],
    "defaultDarknessZones": [
      {
        "u": 0.884,
        "v": 0.755
      },
      {
        "u": 0.125,
        "v": 0.358
      }
    ]
  },
  "219A": {
    "isDarkBorder": false,
    "defaultDarkness": true,
    "openEdges": [],
    "defaultDarknessZones": [
      {
        "u": 0.068,
        "v": 0.402
      },
      {
        "u": 0.886,
        "v": 0.712
      }
    ]
  },
  "220A": {
    "isDarkBorder": false,
    "defaultDarkness": false,
    "defaultDifficult": true,
    "openEdges": [],
    "defaultDifficultZones": [
      {
        "u": 0.726,
        "v": 0.414
      }
    ]
  },
  "220B": {
    "isDarkBorder": false,
    "defaultDarkness": false,
    "defaultDifficult": true,
    "openEdges": [],
    "defaultDifficultZones": [
      {
        "u": 0.184,
        "v": 0.725
      }
    ]
  },
  "221A": {
    "isDarkBorder": false,
    "defaultDarkness": true,
    "openEdges": [],
    "defaultDarknessZones": [
      {
        "u": 0.574,
        "v": 0.753
      },
      {
        "u": 0.347,
        "v": 0.076
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.725,
        "v": 0.946
      },
      {
        "u": 0.913,
        "v": 0.168
      },
      {
        "u": 0.35,
        "v": 0.695
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.651,
        "v": 0.94
      },
      {
        "u": 0.049,
        "v": 0.611
      },
      {
        "u": 0.33,
        "v": 0.169
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.325,
        "v": 0.266
      },
      {
        "u": 0.864,
        "v": 0.691
      },
      {
        "u": 0.587,
        "v": 0.159
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.368,
        "v": 0.822
      },
      {
        "u": 0.1,
        "v": 0.229
      },
      {
        "u": 0.627,
        "v": 0.424
      }
    ]
  },
  "310A": {
    "isDarkBorder": false,
    "defaultDarkness": true,
    "openEdges": [],
    "defaultDarknessZones": [
      {
        "u": 0.898,
        "v": 0.599
      },
      {
        "u": 0.419,
        "v": 0.16
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.769,
        "v": 0.588
      },
      {
        "u": 0.371,
        "v": 0.208
      },
      {
        "u": 0.348,
        "v": 0.935
      }
    ]
  },
  "311A": {
    "isDarkBorder": false,
    "defaultDarkness": false,
    "defaultDifficult": true,
    "openEdges": [],
    "defaultDifficultZones": [
      {
        "u": 0.576,
        "v": 0.624
      }
    ]
  },
  "311B": {
    "isDarkBorder": false,
    "defaultDarkness": true,
    "openEdges": [],
    "defaultDarknessZones": [
      {
        "u": 0.094,
        "v": 0.284
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.146,
        "v": 0.434
      },
      {
        "u": 0.713,
        "v": 0.239
      },
      {
        "u": 0.394,
        "v": 0.86
      }
    ]
  },
  "313A": {
    "isDarkBorder": false,
    "defaultDarkness": false,
    "defaultDifficult": true,
    "openEdges": [],
    "defaultDifficultZones": [
      {
        "u": 0.871,
        "v": 0.432
      },
      {
        "u": 0.315,
        "v": 0.894
      },
      {
        "u": 0.099,
        "v": 0.307
      }
    ]
  },
  "313B": {
    "isDarkBorder": false,
    "defaultDarkness": false,
    "defaultDifficult": true,
    "openEdges": [],
    "defaultDifficultZones": [
      {
        "u": 0.233,
        "v": 0.479
      }
    ]
  },
  "401A": {
    "isDarkBorder": false,
    "defaultDarkness": false,
    "defaultDifficult": true,
    "openEdges": [],
    "defaultDifficultZones": [
      {
        "u": 0.256,
        "v": 0.69
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.107,
        "v": 0.257
      },
      {
        "u": 0.571,
        "v": 0.842
      },
      {
        "u": 0.767,
        "v": 0.234
      },
      {
        "u": 0.362,
        "v": 0.735
      }
    ]
  },
  "402A": {
    "isDarkBorder": false,
    "defaultDarkness": false,
    "defaultDifficult": true,
    "openEdges": [],
    "defaultDifficultZones": [
      {
        "u": 0.507,
        "v": 0.557
      },
      {
        "u": 0.535,
        "v": 0.043
      }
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
    ],
    "defaultDarknessZones": [
      {
        "u": 0.723,
        "v": 0.146
      },
      {
        "u": 0.259,
        "v": 0.854
      },
      {
        "u": 0.102,
        "v": 0.222
      },
      {
        "u": 0.576,
        "v": 0.542
      }
    ]
  }
};

/**
 * Returns the active per-zone Darkness & Difficult Terrain effects for a placed tile.
 * - If `tile.zoneEffects` is explicitly set (user edited zones), returns it directly.
 * - Otherwise initializes automatically from the scanned printed zone medallions in SPECIAL_TILES_MANIFEST.
 */
export function getEffectiveTileZoneEffects(tile: PlacedTile): TileZoneEffect[] {
  if (tile.zoneEffects !== undefined) {
    return tile.zoneEffects;
  }
  const key = `${tile.code}${tile.side}`.toUpperCase();
  const info = SPECIAL_TILES_MANIFEST[key];
  const list: TileZoneEffect[] = [];

  if (info?.defaultDarknessZones && info.defaultDarknessZones.length > 0 && tile.darkness !== false) {
    info.defaultDarknessZones.forEach((z, idx) => {
      list.push({ uid: `def-dark-${key}-${idx}`, kind: 'darkness', u: z.u, v: z.v });
    });
  } else if (tile.darkness) {
    list.push({ uid: `def-dark-${key}-0`, kind: 'darkness', u: 0.5, v: 0.5 });
  }

  if (info?.defaultDifficultZones && info.defaultDifficultZones.length > 0 && tile.difficultTerrain !== false) {
    info.defaultDifficultZones.forEach((z, idx) => {
      list.push({ uid: `def-diff-${key}-${idx}`, kind: 'difficult', u: z.u, v: z.v });
    });
  } else if (tile.difficultTerrain) {
    list.push({ uid: `def-diff-${key}-0`, kind: 'difficult', u: 0.5, v: 0.5 });
  }

  return list;
}
