const DEFAULT_API_BASE_URL = "http://localhost:8000";

export function getApiBaseUrl() {
  const raw = import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL;
  return raw.replace(/\/+$/, "");
}

export class ApiClientError extends Error {
  constructor(message, { status = 0, code = "NETWORK_ERROR" } = {}) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Send raw client request text to the BriefReady backend for AI analysis and rule validation.
 */
export async function analyzeProjectRequest(requestText, { signal } = {}) {
  const baseUrl = getApiBaseUrl();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 75000); // Accounts for Render cold start + Gemini call

  if (signal) {
    signal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  let response;
  try {
    response = await fetch(`${baseUrl}/api/analyze`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ request_text: requestText }),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === "AbortError") {
      throw new ApiClientError(
        "The request timed out while waiting for the analysis server. If the server is waking up from idle, please retry.",
        { status: 504, code: "CLIENT_TIMEOUT" }
      );
    }
    throw new ApiClientError(
      "Could not reach the BriefReady analysis server. Check that the backend is running and accessible.",
      { status: 0, code: "NETWORK_ERROR" }
    );
  } finally {
    clearTimeout(timeoutId);
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const detail =
      payload?.detail ||
      `Analysis failed with HTTP ${response.status}. Please try again.`;
    const code = payload?.code || `HTTP_${response.status}`;
    throw new ApiClientError(detail, { status: response.status, code });
  }

  return payload;
}

/**
 * Check backend health endpoint (used optionally for status indicator).
 */
export async function checkBackendHealth() {
  const baseUrl = getApiBaseUrl();
  const response = await fetch(`${baseUrl}/health`);
  if (!response.ok) {
    throw new Error(`Health check failed: ${response.status}`);
  }
  return response.json();
}
