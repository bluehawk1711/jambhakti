/**
 * Resolver used by the mobile Node tests.
 *
 * Metro (the app's bundler) resolves `@/` aliases and extensionless imports,
 * and swaps in native modules for Expo/React Native. Node does none of that,
 * so this loader supplies exactly what lib/api and lib/store need:
 *
 *   • `@/x` -> mobile/x
 *   • `./x` -> ./x.ts | .tsx | .mjs | .js | /index.ts
 *   • expo-crypto / expo-constants / expo-secure-store /
 *     @react-native-async-storage/async-storage / react-native -> tests/stubs/*
 *
 * Everything else (zustand, buffer, node builtins) resolves normally.
 */

import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(fileURLToPath(new URL("../", import.meta.url)));
const STUBS = path.join(ROOT, "tests", "stubs");

const NATIVE_STUBS = {
  "expo-audio": "expo-audio.mjs",
  "expo-sqlite": "expo-sqlite.mjs",
  "expo-crypto": "expo-crypto.mjs",
  "expo-constants": "expo-constants.mjs",
  "expo-secure-store": "expo-secure-store.mjs",
  "@react-native-async-storage/async-storage": "async-storage.mjs",
  "react-native": "react-native.mjs",
};

const EXTENSIONS = [".ts", ".tsx", ".mjs", ".js"];

/** Metro-style resolution: exact file, then known extension, then index. */
function resolveFile(base) {
  if (existsSync(base) && path.extname(base) !== "") return base;
  for (const ext of EXTENSIONS) {
    if (existsSync(base + ext)) return base + ext;
  }
  for (const ext of EXTENSIONS) {
    const index = path.join(base, `index${ext}`);
    if (existsSync(index)) return index;
  }
  return null;
}

export async function resolve(specifier, context, next) {
  const stub = NATIVE_STUBS[specifier];
  if (stub) {
    return { url: pathToFileURL(path.join(STUBS, stub)).href, shortCircuit: true };
  }

  if (specifier.startsWith("@/")) {
    const resolved = resolveFile(path.join(ROOT, specifier.slice(2)));
    if (resolved) {
      return { url: pathToFileURL(resolved).href, shortCircuit: true };
    }
  }

  if (specifier.startsWith(".") && context.parentURL) {
    const parentDir = path.dirname(fileURLToPath(context.parentURL));
    const resolved = resolveFile(path.resolve(parentDir, specifier));
    if (resolved) {
      return { url: pathToFileURL(resolved).href, shortCircuit: true };
    }
  }

  return next(specifier, context);
}
