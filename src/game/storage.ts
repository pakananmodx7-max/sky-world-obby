import { SaveData } from './types';

const STORAGE_KEY = 'sky_world_obby_save_v1';

export function createDefaultSave(): SaveData {
  return {
    currentStage: 1,
    highestStage: 1,
    coins: 0,
    collectedCoinIds: [],
    elapsedSeconds: 0,
    falls: 0,
    endlessUnlocked: false,
    endlessBestStage: 20,
    muted: false,
    bloomEnabled: true,
    hasPlayed: false,
  };
}

export function loadSaveData(storage?: Pick<Storage, 'getItem'>): SaveData {
  const defaults = createDefaultSave();
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return defaults;
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const collected = Array.isArray(parsed.collectedCoinIds)
      ? parsed.collectedCoinIds.filter((id): id is string => typeof id === 'string')
      : [];
    const currentStage =
      typeof parsed.currentStage === 'number' && Number.isFinite(parsed.currentStage) && parsed.currentStage >= 1
        ? Math.floor(parsed.currentStage)
        : 1;
    const highestStage =
      typeof parsed.highestStage === 'number' && Number.isFinite(parsed.highestStage)
        ? Math.max(currentStage, Math.floor(parsed.highestStage))
        : currentStage;

    return {
      currentStage,
      highestStage,
      coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.floor(parsed.coins) : collected.length,
      collectedCoinIds: Array.from(new Set(collected)),
      elapsedSeconds:
        typeof parsed.elapsedSeconds === 'number' && parsed.elapsedSeconds >= 0 ? parsed.elapsedSeconds : 0,
      falls: typeof parsed.falls === 'number' && parsed.falls >= 0 ? Math.floor(parsed.falls) : 0,
      endlessUnlocked: Boolean(parsed.endlessUnlocked) || highestStage > 20,
      endlessBestStage:
        typeof parsed.endlessBestStage === 'number' && parsed.endlessBestStage >= 20
          ? Math.floor(parsed.endlessBestStage)
          : Math.max(20, highestStage),
      muted: Boolean(parsed.muted),
      bloomEnabled: typeof parsed.bloomEnabled === 'boolean' ? parsed.bloomEnabled : true,
      hasPlayed: Boolean(parsed.hasPlayed) || currentStage > 1 || collected.length > 0,
    };
  } catch {
    return defaults;
  }
}

export function persistSaveData(data: SaveData, storage?: Pick<Storage, 'setItem'>): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return;
    store.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota or privacy mode errors gracefully
  }
}

export function clearSaveData(storage?: Pick<Storage, 'removeItem'>): SaveData {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    store?.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return createDefaultSave();
}
