import { useCallback, useEffect, useMemo, useState } from "react";
import { openDB } from "idb";
import type { DataType, EntityFilterState, SpellFilterState } from "../../specs/store-interface";
import type {
  FiveEtoolsBackground,
  FiveEtoolsClass,
  FiveEtoolsClassFeature,
  FiveEtoolsFeat,
  FiveEtoolsItem,
  FiveEtoolsOptionalFeature,
  FiveEtoolsRace,
  FiveEtoolsSpell,
  FiveEtoolsSubclass,
} from "../../specs/5etools-schema";
import { getSourceOptions } from "../lib/sourceFilters";
import { getCachedSourceMetadata, loadSourceMetadata, type SourceMetadata } from "../lib/sourceMetadata";
import type { SpellSourceLookup } from "../lib/spellAccess";
import { useDataStore, useUIStore } from "../store/uiStore";

const DB_NAME = "actor-editor-data-cache";
const DB_VERSION = 3;
const TTL_MS = 24 * 60 * 60 * 1000;
const DATA_BASES = [
  import.meta.env.VITE_5ETOOLS_BASE,
  "https://raw.githubusercontent.com/5etools-mirror-3/5etools-src/main",
  "https://cdn.jsdelivr.net/gh/5etools-mirror-3/5etools-src@main",
  "https://raw.githubusercontent.com/5etools-mirror-3/5etools-src/master",
  "https://cdn.jsdelivr.net/gh/5etools-mirror-3/5etools-src@master",
  "https://5e.tools",
].filter((value, index, array): value is string => Boolean(value) && array.indexOf(value) === index);

type CachedMeta = { fetchedAt: number };

let classBundlePromise: Promise<{
  classes: FiveEtoolsClass[];
  subclasses: FiveEtoolsSubclass[];
  classFeatures: FiveEtoolsClassFeature[];
}> | null = null;
let spellSourceLookupPromise: Promise<SpellSourceLookup> | null = null;
let spellSourceLookupCache: SpellSourceLookup | null = null;
let sourceMetadataPromise: Promise<Record<string, SourceMetadata>> | null = null;

const DATA_TYPES: DataType[] = [
  "spells",
  "classes",
  "subclasses",
  "classFeatures",
  "backgrounds",
  "races",
  "feats",
  "items",
  "optionalFeatures",
];

async function fetchJson<T>(path: string): Promise<T> {
  const failures: string[] = [];

  for (const base of DATA_BASES) {
    try {
      const response = await fetch(`${base}${path}`, {
        credentials: "omit",
        mode: "cors",
      });

      if (!response.ok) {
        failures.push(`${base}${path} -> ${response.status}`);
        continue;
      }

      return response.json() as Promise<T>;
    } catch (error) {
      failures.push(`${base}${path} -> ${error instanceof Error ? error.message : "NetworkError"}`);
    }
  }

  throw new Error(`Failed to fetch ${path}. Tried: ${failures.join(" ; ")}`);
}

async function fetchClassBundle() {
  if (!classBundlePromise) {
    classBundlePromise = (async () => {
      try {
        const index = await fetchJson<Record<string, string>>("/data/class/index.json");
        const files = await Promise.all(
          Object.values(index).map((file) =>
            fetchJson<{
              class?: FiveEtoolsClass[];
              subclass?: FiveEtoolsSubclass[];
              classFeature?: FiveEtoolsClassFeature[];
              subclassFeature?: FiveEtoolsClassFeature[];
            }>(`/data/class/${file}`),
          ),
        );

        return files.reduce(
          (accumulator, entry) => {
            accumulator.classes.push(...(entry.class ?? []));
            accumulator.subclasses.push(...(entry.subclass ?? []));
            accumulator.classFeatures.push(...(entry.classFeature ?? []));
            accumulator.classFeatures.push(...(entry.subclassFeature ?? []));
            return accumulator;
          },
          {
            classes: [] as FiveEtoolsClass[],
            subclasses: [] as FiveEtoolsSubclass[],
            classFeatures: [] as FiveEtoolsClassFeature[],
          },
        );
      } catch (error) {
        classBundlePromise = null;
        throw error;
      }
    })();
  }
  return classBundlePromise;
}

async function fetchSpellSourceLookup() {
  if (spellSourceLookupCache) {
    return spellSourceLookupCache;
  }

  if (!spellSourceLookupPromise) {
    spellSourceLookupPromise = fetchJson<SpellSourceLookup>("/data/generated/gendata-spell-source-lookup.json")
      .then((lookup) => {
        spellSourceLookupCache = lookup;
        return lookup;
      })
      .catch((error) => {
        spellSourceLookupPromise = null;
        throw error;
      });
  }

  return spellSourceLookupPromise;
}

const FETCHERS: Record<DataType, () => Promise<unknown[]>> = {
  backgrounds: async () => (await fetchJson<{ background?: FiveEtoolsBackground[] }>("/data/backgrounds.json")).background ?? [],
  classFeatures: async () => (await fetchClassBundle()).classFeatures,
  classes: async () => (await fetchClassBundle()).classes,
  feats: async () => (await fetchJson<{ feat?: FiveEtoolsFeat[] }>("/data/feats.json")).feat ?? [],
  items: async () => {
    const [baseItems, magicItems] = await Promise.all([
      fetchJson<{ baseitem?: FiveEtoolsItem[] }>("/data/items-base.json"),
      fetchJson<{ item?: FiveEtoolsItem[] }>("/data/items.json"),
    ]);
    return [...(baseItems.baseitem ?? []), ...(magicItems.item ?? [])];
  },
  optionalFeatures: async () =>
    (await fetchJson<{ optionalfeature?: FiveEtoolsOptionalFeature[] }>("/data/optionalfeatures.json")).optionalfeature ?? [],
  races: async () => (await fetchJson<{ race?: FiveEtoolsRace[] }>("/data/races.json")).race ?? [],
  spells: async () => {
    const index = await fetchJson<Record<string, string>>("/data/spells/index.json");
    const files = await Promise.all(
      Object.values(index).map((file) => fetchJson<{ spell?: FiveEtoolsSpell[] }>(`/data/spells/${file}`)),
    );
    return files.flatMap((file) => file.spell ?? []);
  },
  subclasses: async () => (await fetchClassBundle()).subclasses,
};

export function useDataLoader() {
  const setData = useDataStore((state) => state.setData);
  const setError = useDataStore((state) => state.setError);
  const setStatus = useDataStore((state) => state.setStatus);
  const loadStatus = useDataStore((state) => state.loadStatus);
  const errors = useDataStore((state) => state.errors);
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  const loadAllData = useCallback(async () => {
    const database = await openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        for (const storeName of DATA_TYPES) {
          if (!db.objectStoreNames.contains(storeName)) {
            db.createObjectStore(storeName);
          }
        }
        if (!db.objectStoreNames.contains("meta")) {
          db.createObjectStore("meta");
        }
      },
    });

    const loadOne = async (type: DataType) => {
      const cached = (await database.get(type, "all")) as unknown[] | undefined;
      const meta = (await database.get("meta", type)) as CachedMeta | undefined;
      const isFresh = Boolean(meta && Date.now() - meta.fetchedAt < TTL_MS);

      if (cached?.length) {
        setData(type, cached);
        setStatus(type, "cached");
      }

      if (cached?.length && isFresh) {
        return;
      }

      setStatus(type, "loading");
      try {
        const freshData = await FETCHERS[type]();
        await database.put(type, freshData, "all");
        await database.put("meta", { fetchedAt: Date.now() }, type);
        setData(type, freshData);
        setError(type, "");
        setStatus(type, "fresh");
      } catch (error) {
        setError(type, error instanceof Error ? error.message : `Failed to load ${type}`);
        setStatus(type, cached?.length ? "cached" : "error");
      }
    };

    await Promise.all([
      ...DATA_TYPES.map((type) => loadOne(type)),
      fetchSpellSourceLookup().catch(() => undefined),
      loadSourceMetadata().catch(() => undefined),
    ]);
  }, [setData, setError, setStatus]);

  useEffect(() => {
    let cancelled = false;

    void loadAllData()
      .catch((error) => {
        const message = error instanceof Error ? error.message : "Unknown data loading failure";
        for (const type of DATA_TYPES) {
          setError(type, message);
          setStatus(type, "error");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsBootstrapping(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [loadAllData, setError, setStatus]);

  const isLoading = Object.values(loadStatus).some((status) => status === "idle" || status === "loading");
  return {
    errors,
    isBootstrapping,
    isLoading,
    loadStatus,
  };
}

export function useSpells() {
  const spells = useDataStore((state) => state.spells);
  const homebrewSpells = useDataStore((state) => state.homebrewEntities.spells as FiveEtoolsSpell[]);
  const loadStatus = useDataStore((state) => state.loadStatus.spells);
  const error = useDataStore((state) => state.errors.spells ?? null);
  const mergedSpells = useMemo(() => [...spells, ...homebrewSpells], [homebrewSpells, spells]);

  return {
    error,
    isLoading: loadStatus === "idle" || loadStatus === "loading",
    spells: mergedSpells,
  };
}

export function useSpellSourceLookup() {
  const [lookup, setLookup] = useState<SpellSourceLookup | null>(spellSourceLookupCache);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(!spellSourceLookupCache);

  useEffect(() => {
    if (spellSourceLookupCache) {
      setLookup(spellSourceLookupCache);
      setIsLoading(false);
      return;
    }

    let cancelled = false;

    void fetchSpellSourceLookup()
      .then((result) => {
        if (cancelled) {
          return;
        }

        setLookup(result);
        setError(null);
      })
      .catch((lookupError) => {
        if (cancelled) {
          return;
        }

        setError(lookupError instanceof Error ? lookupError.message : "Failed to load spell access data");
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return {
    error,
    isLoading,
    lookup,
  };
}

export function useSourceCatalog() {
  const spells = useDataStore((state) => state.spells);
  const classes = useDataStore((state) => state.classes);
  const subclasses = useDataStore((state) => state.subclasses);
  const classFeatures = useDataStore((state) => state.classFeatures);
  const backgrounds = useDataStore((state) => state.backgrounds);
  const races = useDataStore((state) => state.races);
  const feats = useDataStore((state) => state.feats);
  const items = useDataStore((state) => state.items);
  const optionalFeatures = useDataStore((state) => state.optionalFeatures);
  const homebrewEntities = useDataStore((state) => state.homebrewEntities);
  const { metadata } = useSourceMetadata();

  return useMemo(
    () =>
      getSourceOptions(
        [
          ...spells,
          ...classes,
          ...subclasses,
          ...classFeatures,
          ...backgrounds,
          ...races,
          ...feats,
          ...items,
          ...optionalFeatures,
          ...(homebrewEntities.spells as FiveEtoolsSpell[]),
          ...(homebrewEntities.classes as FiveEtoolsClass[]),
          ...(homebrewEntities.subclasses as FiveEtoolsSubclass[]),
          ...(homebrewEntities.classFeatures as FiveEtoolsClassFeature[]),
          ...(homebrewEntities.backgrounds as FiveEtoolsBackground[]),
          ...(homebrewEntities.races as FiveEtoolsRace[]),
          ...(homebrewEntities.feats as FiveEtoolsFeat[]),
          ...(homebrewEntities.items as FiveEtoolsItem[]),
          ...(homebrewEntities.optionalFeatures as FiveEtoolsOptionalFeature[]),
        ].map((entry) => entry.source).concat(Object.keys(metadata ?? {})),
      ),
    [
      backgrounds,
      classFeatures,
      classes,
      feats,
      homebrewEntities,
      items,
      metadata,
      optionalFeatures,
      races,
      spells,
      subclasses,
    ],
  );
}

export function useSourceMetadata() {
  const [metadata, setMetadata] = useState<Record<string, SourceMetadata> | null>(getCachedSourceMetadata());
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(!getCachedSourceMetadata());

  useEffect(() => {
    if (getCachedSourceMetadata()) {
      setMetadata(getCachedSourceMetadata());
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    sourceMetadataPromise ??= loadSourceMetadata();

    void sourceMetadataPromise
      .then((result) => {
        if (cancelled) {
          return;
        }

        setMetadata(result);
        setError(null);
      })
      .catch((metadataError) => {
        if (cancelled) {
          return;
        }

        sourceMetadataPromise = null;
        setError(metadataError instanceof Error ? metadataError.message : "Failed to load source metadata");
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return {
    error,
    isLoading,
    metadata,
  };
}

export function useClasses() {
  return useEntityCollection<FiveEtoolsClass>("classes", (state) => state.classFilters);
}

export function useBackgrounds() {
  return useEntityCollection<FiveEtoolsBackground>("backgrounds", (state) => state.backgroundFilters);
}

export function useRaces() {
  return useEntityCollection<FiveEtoolsRace>("races", (state) => state.raceFilters);
}

export function useFeats() {
  return useEntityCollection<FiveEtoolsFeat>("feats", (state) => state.featFilters);
}

export function useItems() {
  return useEntityCollection<FiveEtoolsItem>("items", (state) => state.itemFilters);
}

function useEntityCollection<T extends { name: string; source: string }>(
  type: DataType,
  selectFilters: (state: ReturnType<typeof useUIStore.getState>) => EntityFilterState | SpellFilterState,
) {
  const items = useDataStore((state) => (state[type] as T[]) ?? []);
  const homebrew = useDataStore((state) => (state.homebrewEntities[type] as T[]) ?? []);
  const status = useDataStore((state) => state.loadStatus[type]);
  const error = useDataStore((state) => state.errors[type] ?? null);
  const filters = useUIStore(selectFilters as never) as EntityFilterState;

  const filteredItems = useMemo(() => {
    const merged = [...items, ...homebrew];
    return merged.filter((item) => {
      if (filters.search && !item.name.toLowerCase().includes(filters.search.toLowerCase())) {
        return false;
      }
      if (filters.sources.length && !filters.sources.includes(item.source)) {
        return false;
      }
      return true;
    });
  }, [filters.search, filters.sources, homebrew, items]);

  return {
    error,
    isLoading: status === "idle" || status === "loading",
    items: filteredItems,
  };
}

type HomebrewPayload = Record<string, unknown[] | undefined>;

export function useHomebrew() {
  const addHomebrew = useDataStore((state) => state.addHomebrew);
  const clearHomebrew = useDataStore((state) => state.clearHomebrew);

  return {
    clearHomebrew,
    uploadHomebrew: async (file: File) => {
      const content = await file.text();
      const parsed = JSON.parse(content) as HomebrewPayload;
      const mapping: Array<[DataType, string]> = [
        ["backgrounds", "background"],
        ["classes", "class"],
        ["subclasses", "subclass"],
        ["classFeatures", "classFeature"],
        ["feats", "feat"],
        ["items", "item"],
        ["optionalFeatures", "optionalfeature"],
        ["races", "race"],
        ["spells", "spell"],
      ];

      for (const [type, legacyKey] of mapping) {
        const direct = parsed[type];
        const legacy = parsed[legacyKey];
        const entities = direct ?? legacy ?? [];
        if (entities.length) {
          addHomebrew(type, entities);
        }
      }
    },
  };
}
