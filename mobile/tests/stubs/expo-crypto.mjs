/**
 * expo-crypto stub — real MD5 via node:crypto so request signing matches
 * backend/includes/function.php (md5(saltKey + salt)).
 */
import { createHash } from "node:crypto";

export const CryptoDigestAlgorithm = {
  MD5: "MD5",
  SHA1: "SHA1",
  SHA256: "SHA256",
};

export async function digestStringAsync(algorithm, data) {
  const name = algorithm === CryptoDigestAlgorithm.MD5 ? "md5" : "sha256";
  return createHash(name).update(String(data)).digest("hex");
}
