import { Buffer } from "buffer";
import { API_CONFIG } from "./apiConfig";

function generateSalt(): string {
  return Math.random().toString(36).substring(2, 15);
}

function generateSign(salt: string): string {
  const key = API_CONFIG.saltKey;
  let hash = 0;
  const combined = key + salt;
  for (let i = 0; i < combined.length; i++) {
    const char = combined.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  const hex = Math.abs(hash).toString(16).padStart(8, "0");
  return hex.substring(0, 32);
}

interface RequestData {
  method_name: string;
  user_id?: number;
  package_name?: string;
  sign?: string;
  salt?: string;
  [key: string]: any;
}

function encodeRequest(data: RequestData): string {
  const salt = generateSalt();
  const sign = generateSign(salt);

  const payload = {
    ...data,
    package_name: data.package_name || API_CONFIG.packageName,
    sign,
    salt,
  };

  const jsonStr = JSON.stringify(payload);
  const base64 = Buffer.from(jsonStr).toString("base64");
  return encodeURIComponent(base64);
}

interface ApiResponse<T = any> {
  ONLINE_MP3?: T;
  success?: number;
  msg?: string;
}

export async function apiRequest<T = any>(
  method: string,
  params: Record<string, any> = {},
  userId?: number
): Promise<T> {
  const requestData: RequestData = {
    method_name: method,
    ...params,
  };

  if (userId) {
    requestData.user_id = userId;
  }

  const encodedData = encodeRequest(requestData);

  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    API_CONFIG.timeout
  );

  try {
    const formData = new URLSearchParams();
    formData.append("data", encodedData);

    const response = await fetch(API_CONFIG.baseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formData.toString(),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const json: ApiResponse<T> = await response.json();

    if (json.success === -1) {
      throw new Error(json.msg || "API request failed");
    }

    return json.ONLINE_MP3 as T;
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof Error) {
      if (error.name === "AbortError") {
        throw new Error("Request timeout");
      }
      throw error;
    }
    throw new Error("Unknown error occurred");
  }
}

export async function apiRequestWithRetry<T = any>(
  method: string,
  params: Record<string, any> = {},
  userId?: number
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= API_CONFIG.retryAttempts; attempt++) {
    try {
      return await apiRequest<T>(method, params, userId);
    } catch (error) {
      lastError = error as Error;

      if (attempt < API_CONFIG.retryAttempts) {
        await new Promise((resolve) =>
          setTimeout(resolve, API_CONFIG.retryDelay * (attempt + 1))
        );
      }
    }
  }

  throw lastError;
}
