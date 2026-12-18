export type ByokLlmConfig = {
  baseUrl: string;
  model: string;
  apiKey: string;
};

export type ByokStoreState = {
  activeProviderId: string;
  providers: Record<string, ByokLlmConfig>;
};

export const BYOK_STORAGE_KEY = "ordline.byok.providers";

export const BYOK_PROVIDERS: ReadonlyArray<{
  id: string;
  label: string;
  baseUrl: string;
}> = [
  { id: "openai", label: "OpenAI", baseUrl: "https://api.openai.com/v1" },
  {
    id: "gemini",
    label: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
  },
  { id: "groq", label: "Groq", baseUrl: "https://api.groq.com/openai/v1" },
  { id: "ollama", label: "Ollama (Local)", baseUrl: "http://host.docker.internal:11434/v1" },
  { id: "custom", label: "Custom", baseUrl: "" },
];

export function getProviderDefaultConfig(providerId: string): ByokLlmConfig {
  const preset = BYOK_PROVIDERS.find((p) => p.id === providerId);
  return { baseUrl: preset?.baseUrl ?? "", model: "", apiKey: "" };
}

export function readByokStore(): ByokStoreState {
  if (typeof window === "undefined") {
    return { activeProviderId: "", providers: {} };
  }
  try {
    const raw = window.localStorage.getItem(BYOK_STORAGE_KEY);
    if (!raw) return { activeProviderId: "", providers: {} };
    const parsed = JSON.parse(raw) as Partial<ByokStoreState>;
    const activeProviderId =
      typeof parsed.activeProviderId === "string" ? parsed.activeProviderId : "";
    const providers: Record<string, ByokLlmConfig> = {};
    if (parsed.providers && typeof parsed.providers === "object") {
      for (const [id, entry] of Object.entries(parsed.providers)) {
        if (!entry || typeof entry !== "object") continue;
        providers[id] = {
          baseUrl: typeof entry.baseUrl === "string" ? entry.baseUrl : "",
          model: typeof entry.model === "string" ? entry.model : "",
          apiKey: typeof entry.apiKey === "string" ? entry.apiKey : "",
        };
      }
    }
    return { activeProviderId, providers };
  } catch {
    return { activeProviderId: "", providers: {} };
  }
}

export function writeByokStore(state: ByokStoreState): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(state));
}

export function getActiveByokConfig(): ByokLlmConfig {
  const store = readByokStore();
  if (!store.activeProviderId) {
    return { baseUrl: "", model: "", apiKey: "" };
  }
  return store.providers[store.activeProviderId] ?? getProviderDefaultConfig(store.activeProviderId);
}

export function getByokHeaders(): Record<string, string> {
  const { apiKey, baseUrl, model } = getActiveByokConfig();
  const headers: Record<string, string> = {};
  if (apiKey) headers["X-LLM-API-Key"] = apiKey;
  if (baseUrl) headers["X-LLM-Base-URL"] = baseUrl;
  if (model) headers["X-LLM-Model"] = model;
  return headers;
}
