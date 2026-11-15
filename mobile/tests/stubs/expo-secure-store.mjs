/**
 * In-memory expo-secure-store stub (Keychain/Keystore on device).
 */
const memory = new Map();

export async function getItemAsync(key) {
  return memory.has(key) ? memory.get(key) : null;
}

export async function setItemAsync(key, value) {
  memory.set(key, value);
}

export async function deleteItemAsync(key) {
  memory.delete(key);
}
