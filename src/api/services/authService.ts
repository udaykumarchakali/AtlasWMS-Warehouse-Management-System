import type {
  ApiServiceResult,
  AuthUser,
  LoginRequest,
  LoginResponse,
} from '../../types/api';
import {
  apiRequest,
  clearStoredTokens,
  getStoredAccessToken,
  setStoredTokens,
  toApiErrorPayload,
} from '../client';
import { API_ENDPOINTS } from '../config';
import { mapBackendAuthUser, type BackendAuthUserDto } from '../mappers';

interface BackendLoginResponse {
  access: string;
  refresh: string;
  user: BackendAuthUserDto;
}

/**
 * Authentication service connected to Django REST Framework JWT endpoints:
 * - POST /api/auth/login/
 * - POST /api/auth/logout/
 * - GET  /api/auth/me/
 */
export const authService = {
  async login(credentials: LoginRequest): Promise<ApiServiceResult<LoginResponse>> {
    const username = credentials.username.trim();
    const password = credentials.password;

    if (!username || !password) {
      return {
        ok: false,
        error: {
          status: 400,
          code: 'VALIDATION_ERROR',
          message: 'Username and password are required.',
        },
      };
    }

    try {
      const response = await apiRequest<BackendLoginResponse, LoginRequest>(
        API_ENDPOINTS.auth.login,
        {
          method: 'POST',
          body: { username, password },
          requiresAuth: false,
        }
      );

      setStoredTokens(response.access, response.refresh);
      return {
        ok: true,
        data: {
          user: mapBackendAuthUser(response.user),
          accessToken: response.access,
          refreshToken: response.refresh,
        },
      };
    } catch (error) {
      return { ok: false, error: toApiErrorPayload(error) };
    }
  },

  async getCurrentUser(): Promise<ApiServiceResult<AuthUser>> {
    try {
      const response = await apiRequest<BackendAuthUserDto>(API_ENDPOINTS.auth.me, {
        method: 'GET',
      });
      return {
        ok: true,
        data: mapBackendAuthUser(response),
      };
    } catch (error) {
      return { ok: false, error: toApiErrorPayload(error) };
    }
  },

  async logout(): Promise<ApiServiceResult<{ loggedOut: boolean }>> {
    const hasToken = Boolean(getStoredAccessToken());
    try {
      if (hasToken) {
        await apiRequest<{ detail: string }>(API_ENDPOINTS.auth.logout, {
          method: 'POST',
        });
      }
    } catch {
      // Clear local session even if backend token already expired or server is unreachable
    } finally {
      clearStoredTokens();
    }

    return { ok: true, data: { loggedOut: true } };
  },
};
