/**
 * In-memory Access Token store for Real API Mode.
 * NEVER persists Access Tokens, Refresh Tokens, Passwords, or OTPs into localStorage or sessionStorage.
 * Refresh Token is managed exclusively by the Backend via HttpOnly Cookie.
 */
let memoryAccessToken: string | null = null;
let memoryAccessTokenExpiresAt: string | null = null;

export const tokenStore = {
  getAccessToken(): string | null {
    return memoryAccessToken;
  },
  getExpiresAt(): string | null {
    return memoryAccessTokenExpiresAt;
  },
  setAccessToken(token: string | null, expiresAt?: string | null): void {
    memoryAccessToken = token;
    memoryAccessTokenExpiresAt = expiresAt ?? null;
  },
  clear(): void {
    memoryAccessToken = null;
    memoryAccessTokenExpiresAt = null;
  },
};
