export const API_CONFIG = {
  baseUrl: "http://localhost:8000/api.php",

  saltKey: "viaviweb",

  packageName: "com.Jambh.bhakti",

  timeout: 15000,

  retryAttempts: 2,

  retryDelay: 1000,
};

export const setImageBaseUrl = (url: string) => {
  API_CONFIG.baseUrl = url;
};
