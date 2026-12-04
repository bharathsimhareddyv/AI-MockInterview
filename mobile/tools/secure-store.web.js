// Web-only stand-in for expo-secure-store (used by `expo start --web` and the
// screenshot audit). Native builds keep using the real encrypted store.
const store = typeof window !== "undefined" && window.localStorage ? window.localStorage : null;
const memory = new Map();

export async function getItemAsync(key) {
  return store ? store.getItem(key) : memory.get(key) ?? null;
}
export async function setItemAsync(key, value) {
  if (store) store.setItem(key, value);
  else memory.set(key, value);
}
export async function deleteItemAsync(key) {
  if (store) store.removeItem(key);
  else memory.delete(key);
}
export function isAvailableAsync() {
  return Promise.resolve(true);
}
