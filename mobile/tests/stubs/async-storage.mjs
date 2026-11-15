/**
 * In-memory AsyncStorage / SecureStore stubs. The tests only need a store
 * that resolves asynchronously so persist() behaves like it does on device.
 */
const memory = new Map();

export default {
  async getItem(key) {
    return memory.has(key) ? memory.get(key) : null;
  },
  async setItem(key, value) {
    memory.set(key, value);
  },
  async removeItem(key) {
    memory.delete(key);
  },
  async clear() {
    memory.clear();
  },
};
