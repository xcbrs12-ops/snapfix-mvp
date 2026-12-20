import AsyncStorage from "@react-native-async-storage/async-storage";

export const DEVICE_ID_STORAGE_KEY = "snapfix_device_id";

let deviceIdPromise: Promise<string> | null = null;

function randomHex(length: number): string {
  let out = "";
  while (out.length < length) {
    out += Math.floor(Math.random() * 0x100000000)
      .toString(16)
      .padStart(8, "0");
  }
  return out.slice(0, length);
}

/** Generates a new device id in the form `sf-xxxxxxxx-xxxx`. */
export function generateDeviceId(): string {
  return `sf-${randomHex(8)}-${randomHex(4)}`;
}

async function loadOrCreateDeviceId(): Promise<string> {
  try {
    const stored = await AsyncStorage.getItem(DEVICE_ID_STORAGE_KEY);
    const trimmed = stored ? stored.trim() : "";
    if (trimmed) return trimmed;
  } catch (e) {
    // 저장소를 읽지 못해도 진단 흐름은 막지 않는다.
  }

  const fresh = generateDeviceId();
  try {
    await AsyncStorage.setItem(DEVICE_ID_STORAGE_KEY, fresh);
  } catch (e) {
    // 저장에 실패하면 이번 실행 동안만 같은 ID를 사용한다.
  }
  return fresh;
}

/**
 * Returns a stable per-install device id, persisted in AsyncStorage under
 * `snapfix_device_id`. Concurrent callers share the same promise so only one
 * id is ever generated.
 */
export function getDeviceId(): Promise<string> {
  if (!deviceIdPromise) {
    deviceIdPromise = loadOrCreateDeviceId().catch(() => generateDeviceId());
  }
  return deviceIdPromise;
}
