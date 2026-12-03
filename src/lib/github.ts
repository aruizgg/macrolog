import { GitHubConfig } from '../types';

export interface GitHubFileResult {
  exists: boolean;
  content: string;
  sha?: string;
}

export class GitHubApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
  }
}

/**
 * Proper UTF-8 safe Base64 encoding for GitHub Contents API (handles Spanish accents, ñ, emojis).
 */
export function encodeBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

/**
 * Proper UTF-8 safe Base64 decoding for GitHub Contents API.
 */
export function decodeBase64Utf8(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

function buildHeaders(token: string): HeadersInit {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

function normalizePath(path: string): string {
  return path.replace(/^\/+|\/+$/g, '');
}

export function isConfigComplete(cfg: GitHubConfig | null | undefined): cfg is GitHubConfig {
  return Boolean(cfg && cfg.owner.trim() && cfg.repo.trim() && cfg.token.trim());
}

export function getDataPath(cfg: GitHubConfig, filename: string): string {
  const base = normalizePath(cfg.basePath || 'data');
  return base ? `${base}/${filename}` : filename;
}

/**
 * Verifies repository access and returns repo metadata.
 */
export async function testRepoConnection(
  cfg: GitHubConfig
): Promise<{ fullName: string; isPrivate: boolean; defaultBranch: string }> {
  const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner.trim())}/${encodeURIComponent(
    cfg.repo.trim()
  )}`;
  const res = await fetch(url, {
    headers: buildHeaders(cfg.token),
    cache: 'no-store',
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg = (body as { message?: string }).message || res.statusText;
    throw new GitHubApiError(res.status, `GitHub (${res.status}): ${msg}`);
  }
  const data = (await res.json()) as {
    full_name: string;
    private: boolean;
    default_branch: string;
  };
  return {
    fullName: data.full_name,
    isPrivate: data.private,
    defaultBranch: data.default_branch || 'main',
  };
}

/**
 * Fetches a single file from the repo. Returns { exists: false } on 404.
 */
export async function getRepoFile(cfg: GitHubConfig, path: string): Promise<GitHubFileResult> {
  const cleanPath = normalizePath(path);
  const encodedPath = cleanPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const branch = encodeURIComponent(cfg.branch.trim() || 'main');
  const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner.trim())}/${encodeURIComponent(
    cfg.repo.trim()
  )}/contents/${encodedPath}?ref=${branch}`;

  const res = await fetch(url, {
    headers: buildHeaders(cfg.token),
    cache: 'no-store',
  });

  if (res.status === 404) {
    return { exists: false, content: '' };
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg = (body as { message?: string }).message || res.statusText;
    throw new GitHubApiError(res.status, `Error leyendo ${cleanPath} (${res.status}): ${msg}`);
  }

  const data = (await res.json()) as { content?: string; sha?: string; encoding?: string };
  const content = data.content ? decodeBase64Utf8(data.content) : '';
  return {
    exists: true,
    content,
    sha: data.sha,
  };
}

/**
 * Creates or updates a file in the GitHub repo. Automatically resolves the latest SHA
 * if not provided or on a 409 conflict retry.
 */
export async function putRepoFile(
  cfg: GitHubConfig,
  path: string,
  content: string,
  message: string,
  knownSha?: string
): Promise<string> {
  const cleanPath = normalizePath(path);
  const encodedPath = cleanPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const branch = cfg.branch.trim() || 'main';
  const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner.trim())}/${encodeURIComponent(
    cfg.repo.trim()
  )}/contents/${encodedPath}`;

  let sha = knownSha;
  if (!sha) {
    const existing = await getRepoFile(cfg, cleanPath);
    if (existing.exists) {
      sha = existing.sha;
    }
  }

  const doPut = async (currentSha?: string) => {
    const payload: Record<string, string> = {
      message,
      content: encodeBase64Utf8(content),
      branch,
    };
    if (currentSha) {
      payload.sha = currentSha;
    }
    return fetch(url, {
      method: 'PUT',
      headers: {
        ...buildHeaders(cfg.token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  };

  let res = await doPut(sha);

  // Retry once on 409/422 SHA mismatch by re-fetching latest SHA
  if (res.status === 409 || res.status === 422) {
    const latest = await getRepoFile(cfg, cleanPath);
    res = await doPut(latest.sha);
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg = (body as { message?: string }).message || res.statusText;
    throw new GitHubApiError(res.status, `Error guardando ${cleanPath} (${res.status}): ${msg}`);
  }

  const data = (await res.json()) as { content?: { sha?: string } };
  return data.content?.sha || '';
}

/**
 * Lists available monthly CSV files (YYYY-MM.csv) inside the configured basePath.
 */
export async function listDataMonths(cfg: GitHubConfig): Promise<string[]> {
  const base = normalizePath(cfg.basePath || 'data');
  const encodedBase = base
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const branch = encodeURIComponent(cfg.branch.trim() || 'main');
  const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner.trim())}/${encodeURIComponent(
    cfg.repo.trim()
  )}/contents/${encodedBase}?ref=${branch}`;

  const res = await fetch(url, {
    headers: buildHeaders(cfg.token),
    cache: 'no-store',
  });
  if (res.status === 404) return [];
  if (!res.ok) return [];

  const items = (await res.json()) as Array<{ name: string; type: string }>;
  if (!Array.isArray(items)) return [];

  return items
    .filter((i) => i.type === 'file' && /^\d{4}-\d{2}\.csv$/.test(i.name))
    .map((i) => i.name.replace(/\.csv$/, ''))
    .sort();
}
