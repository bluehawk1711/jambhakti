import { Buffer } from "buffer";
import { API_CONFIG } from "./apiConfig";

function generateSignature(action: string, salt: string): string {
  const combined = salt + action;
  // Simple MD5-like hash for signing (matching backend checkSignSalt)
  let hash = 0;
  for (let i = 0; i < combined.length; i++) {
    const char = combined.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(8, "0");
}

export async function apiRequest(
  action: string,
  params: Record<string, any> = {}
): Promise<any> {
  const salt = API_CONFIG.saltKey;
  const signature = generateSignature(action, salt);

  const payload = {
    action,
    ...params,
    sign: signature,
  };

  const encodedData = Buffer.from(JSON.stringify(payload)).toString("base64");

  const formData = new FormData();
  formData.append("data", encodedData);

  const response = await fetch(API_CONFIG.baseUrl, {
    method: "POST",
    body: formData,
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  const result = await response.json();

  if (result.status === "error") {
    throw new Error(result.message || "API request failed");
  }

  return result;
}

export function extractSongsFromResponse(data: any): any[] {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (data.ONLINE_MP3) {
    const mp3Data = data.ONLINE_MP3;
    if (typeof mp3Data === "object") {
      const keys = Object.keys(mp3Data);
      for (const key of keys) {
        if (Array.isArray(mp3Data[key])) {
          return mp3Data[key];
        }
      }
      return Object.values(mp3Data).flat();
    }
  }
  if (data.songs) return data.songs;
  if (data.data) return Array.isArray(data.data) ? data.data : [data.data];
  return [];
}
