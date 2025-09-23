import { TokenPair, RefreshTokenConfig } from '../types/api';

export class TokenManager {
  private config: Required<RefreshTokenConfig>;

  constructor(config: RefreshTokenConfig) {
    this.config = {
      refreshTokenKey: 'refreshToken',
      accessTokenKey: 'authToken',
      retryAttempts: 1,
      onTokenRefresh: () => {},
      onRefreshFailure: () => {},
      ...config,
    };
  }

  /**
   * Get the current access token from localStorage
   */
  getAccessToken(): string | null {
    return localStorage.getItem(this.config.accessTokenKey);
  }

  /**
   * Get the current refresh token from localStorage
   */
  getRefreshToken(): string | null {
    return localStorage.getItem(this.config.refreshTokenKey);
  }

  /**
   * Store tokens in localStorage
   */
  setTokens(tokens: TokenPair): void {
    localStorage.setItem(this.config.accessTokenKey, tokens.accessToken);
    localStorage.setItem(this.config.refreshTokenKey, tokens.refreshToken);
    
    // Store expiration time if provided
    if (tokens.expiresIn) {
      const expirationTime = Date.now() + (tokens.expiresIn * 1000);
      localStorage.setItem(`${this.config.accessTokenKey}_expires`, expirationTime.toString());
    }

    // Call the onTokenRefresh callback
    this.config.onTokenRefresh(tokens);
  }

  /**
   * Clear all tokens from localStorage
   */
  clearTokens(): void {
    localStorage.removeItem(this.config.accessTokenKey);
    localStorage.removeItem(this.config.refreshTokenKey);
    localStorage.removeItem(`${this.config.accessTokenKey}_expires`);
  }

  /**
   * Check if the access token is expired
   */
  isTokenExpired(): boolean {
    const expirationTime = localStorage.getItem(`${this.config.accessTokenKey}_expires`);
    if (!expirationTime) {
      return false; // No expiration time set, assume not expired
    }
    
    return Date.now() >= parseInt(expirationTime, 10);
  }

  /**
   * Check if we have a valid refresh token
   */
  hasValidRefreshToken(): boolean {
    return this.getRefreshToken() !== null;
  }

  /**
   * Get the refresh token endpoint
   */
  getRefreshEndpoint(): string {
    return this.config.refreshTokenEndpoint;
  }

  /**
   * Get the number of retry attempts
   */
  getRetryAttempts(): number {
    return this.config.retryAttempts;
  }

  /**
   * Call the refresh failure callback
   */
  handleRefreshFailure(error: any): void {
    this.config.onRefreshFailure(error);
  }

  /**
   * Update the configuration
   */
  updateConfig(newConfig: Partial<RefreshTokenConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }
}
