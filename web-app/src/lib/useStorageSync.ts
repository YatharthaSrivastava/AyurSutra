import { useEffect } from "react";

export const AYURSUTRA_STORAGE_EVENT = "ayursutra-storage-change";

/**
 * Broadcasts a same-tab storage change so other mounted components can re-sync immediately.
 * Native `window.storage` handles cross-tab synchronization automatically.
 */
export function emitStorageSync(key: string) {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent(AYURSUTRA_STORAGE_EVENT, { detail: { key } }));
  } catch {
    // ignore dispatch errors in restricted environments
  }
}

/**
 * Subscribes to both cross-tab (`storage`) and same-tab (`ayursutra-storage-change`) updates.
 * Pass `keys` (exact key or prefix matches) to filter which updates trigger `onChange`.
 */
export function useStorageSync(
  keys: string[] | undefined,
  onChange: (changedKey: string) => void
) {
  useEffect(() => {
    const matches = (changedKey: string | null) => {
      if (!changedKey) return true;
      if (!keys || keys.length === 0) return true;
      return keys.some((k) => changedKey === k || changedKey.startsWith(k));
    };

    const handleNativeStorage = (e: StorageEvent) => {
      if (matches(e.key)) {
        onChange(e.key || "");
      }
    };

    const handleLocalSync = (e: Event) => {
      const detail = (e as CustomEvent<{ key?: string }>).detail;
      const changedKey = detail?.key || "";
      if (matches(changedKey)) {
        onChange(changedKey);
      }
    };

    window.addEventListener("storage", handleNativeStorage);
    window.addEventListener(AYURSUTRA_STORAGE_EVENT, handleLocalSync);

    return () => {
      window.removeEventListener("storage", handleNativeStorage);
      window.removeEventListener(AYURSUTRA_STORAGE_EVENT, handleLocalSync);
    };
  }, [keys?.join("|"), onChange]);
}
