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
        "u": 0.797,
        "v": 0.301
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
        "u": 0.457,
        "v": 0.081
      },
      {
        "u": 0.84,
        "v": 0.956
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
        "u": 0.049,
        "v": 0.766
      },
      {
        "u": 0.209,
        "v": 0.229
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
        "u": 0.54,
        "v": 0.575
      },
      {
        "u": 0.834,
        "v": 0.795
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
        "u": 0.813,
        "v": 0.407
      },
      {
        "u": 0.232,
        "v": 0.362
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
        "u": 0.87,
        "v": 0.318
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
        "v": 0.184
      },
      {
        "u": 0.77,
        "v": 0.406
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
        "v": 0.795
      },
      {
        "u": 0.33,
        "v": 0.155
      },
      {
        "u": 0.501,
        "v": 0.174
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
    "defaultDifficultZones": [
      {
        "u": 0.352,
        "v": 0.786
      },
      {
        "u": 0.263,
        "v": 0.552
      }
    ],
    "defaultDarknessZones": [
      {
        "u": 0.816,
        "v": 0.195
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
        "u": 0.831,
        "v": 0.526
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
        "v": 0.6
      },
      {
        "u": 0.123,
        "v": 0.47
      },
      {
        "u": 0.847,
        "v": 0.368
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
        "u": 0.759,
        "v": 0.173
      },
      {
        "u": 0.723,
        "v": 0.698
      },
      {
        "u": 0.063,
        "v": 0.642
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
        "u": 0.351,
        "v": 0.696
      },
      {
        "u": 0.723,
        "v": 0.942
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
        "u": 0.335,
        "v": 0.169
      },
      {
        "u": 0.956,
        "v": 0.525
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
        "u": 0.863,
        "v": 0.688
      },
      {
        "u": 0.125,
        "v": 0.132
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
        "u": 0.302,
        "v": 0.153
      },
      {
        "u": 0.1,
        "v": 0.229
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
        "u": 0.35,
        "v": 0.929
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
        "u": 0.147,
        "v": 0.433
      },
      {
        "u": 0.719,
        "v": 0.237
      },
      {
        "u": 0.401,
        "v": 0.856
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
        "u": 0.57,
        "v": 0.84
      },
      {
        "u": 0.767,
        "v": 0.233
      },
      {
        "u": 0.106,
        "v": 0.255
      },
      {
        "u": 0.362,
        "v": 0.735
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
        "u": 0.103,
        "v": 0.22
      },
      {
        "u": 0.722,
        "v": 0.146
      },
      {
        "u": 0.258,
        "v": 0.853
      },
      {
        "u": 0.575,
        "v": 0.538
      },
      {
        "u": 0.299,
        "v": 0.122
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
        "u": 0.354,
        "v": 0.763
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
        "u": 0.548,
        "v": 0.368
      },
      {
        "u": 0.342,
        "v": 0.044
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
        "u": 0.728,
        "v": 0.419
      },
      {
        "u": 0.23,
        "v": 0.849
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
        "u": 0.176,
        "v": 0.723
      },
      {
        "u": 0.34,
        "v": 0.534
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
        "u": 0.572,
        "v": 0.624
      },
      {
        "u": 0.491,
        "v": 0.262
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
        "u": 0.313,
        "v": 0.893
      },
      {
        "u": 0.096,
        "v": 0.303
      },
      {
        "u": 0.868,
        "v": 0.433
      },
      {
        "u": 0.699,
        "v": 0.096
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
        "u": 0.232,
        "v": 0.477
      },
      {
        "u": 0.811,
        "v": 0.179
      },
      {
        "u": 0.287,
        "v": 0.045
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
        "u": 0.252,
        "v": 0.689
      },
      {
        "u": 0.868,
        "v": 0.393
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
        "v": 0.558
      },
      {
        "u": 0.532,
        "v": 0.04
      }
    ]
  },
  "212A": {
    "isDarkBorder": false,
    "defaultDarkness": true,
    "openEdges": [],
    "defaultDarknessZones": [
      {
        "u": 0.936,
        "v": 0.335
      }
    ]
  },
  "215A": {
    "isDarkBorder": false,
    "defaultDarkness": true,
    "openEdges": [],
    "defaultDarknessZones": [
      {
        "u": 0.284,
        "v": 0.796
      },
      {
        "u": 0.685,
        "v": 0.239
      }
    ]
  },
  "216A": {
    "isDarkBorder": false,
    "defaultDarkness": true,
    "openEdges": [],
    "defaultDarknessZones": [
      {
        "u": 0.862,
        "v": 0.534
      }
    ]
  },
  "219A": {
    "isDarkBorder": false,
    "defaultDarkness": true,
    "openEdges": [],
    "defaultDarknessZones": [
      {
        "u": 0.5,
        "v": 0.5
      }
    ]
  },
  "221A": {
    "isDarkBorder": false,
    "defaultDarkness": true,
    "openEdges": [],
    "defaultDarknessZones": [
      {
        "u": 0.346,
        "v": 0.072
      }
    ]
  },
  "310A": {
    "isDarkBorder": false,
    "defaultDarkness": true,
    "openEdges": [],
    "defaultDarknessZones": [
      {
        "u": 0.416,
        "v": 0.159
      }
    ]
  },
  "311B": {
    "isDarkBorder": false,
    "defaultDarkness": true,
    "openEdges": [],
    "defaultDarknessZones": [
      {
        "u": 0.091,
        "v": 0.28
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
