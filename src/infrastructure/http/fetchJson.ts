export async function fetchJson(url: URL, init?: RequestInit): Promise<unknown> {
  const response = await fetch(url, init);
  const payload: unknown = await response.json();

  if (!response.ok) {
    const errorMessage = isErrorPayload(payload)
      ? payload.message
      : `Data request failed with status ${response.status}.`;
    throw new HttpResponseError(errorMessage, response.status);
  }

  return payload;
}

export class HttpResponseError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'HttpResponseError';
  }
}

function isErrorPayload(value: unknown): value is { message: string } {
  return typeof value === 'object'
    && value !== null
    && 'message' in value
    && typeof value.message === 'string';
}
