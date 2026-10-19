// Calls our own API. Any non-2xx answer is thrown, so an error body is never shown as data.

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function callApi<T>(path: string, token: string | null): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new ApiError('The server could not be reached. Check the connection and try again.', 0);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(body.message ?? `The server answered ${res.status}`, res.status);
  }
  return body as T;
}
