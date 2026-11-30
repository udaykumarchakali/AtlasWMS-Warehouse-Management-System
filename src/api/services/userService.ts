import type {
  ApiServiceResult,
  CreateUserInput,
  ManagedUser,
  ToggleUserStatusRequest,
  UpdateUserInput,
} from '../../types/api';
import { apiRequest, toApiErrorPayload } from '../client';
import { API_ENDPOINTS } from '../config';
import { mapBackendManagedUser, type BackendManagedUserDto } from '../mappers';

interface BackendUserListResponse {
  count: number;
  results: BackendManagedUserDto[];
}

interface BackendUserMutationResponse {
  message: string;
  user: BackendManagedUserDto;
}

/**
 * Admin user management service connected to Django REST Framework endpoints:
 * - GET   /api/users/
 * - POST  /api/users/
 * - PUT   /api/users/{id}/
 * - PATCH /api/users/{id}/status/
 */
export const userService = {
  async listUsers(signal?: AbortSignal): Promise<ApiServiceResult<ManagedUser[]>> {
    try {
      const response = await apiRequest<BackendUserListResponse>(
        API_ENDPOINTS.users.list,
        { method: 'GET', signal }
      );
      return {
        ok: true,
        data: (response.results ?? []).map(mapBackendManagedUser),
      };
    } catch (error) {
      return { ok: false, error: toApiErrorPayload(error) };
    }
  },

  async createUser(
    payload: CreateUserInput
  ): Promise<ApiServiceResult<ManagedUser>> {
    try {
      const response = await apiRequest<BackendUserMutationResponse>(
        API_ENDPOINTS.users.create,
        {
          method: 'POST',
          body: {
            username: payload.username.trim(),
            full_name: payload.fullName.trim(),
            password: payload.password,
            role: payload.role,
          },
        }
      );
      return {
        ok: true,
        data: mapBackendManagedUser(response.user),
      };
    } catch (error) {
      return { ok: false, error: toApiErrorPayload(error) };
    }
  },

  async updateUser(
    payload: UpdateUserInput
  ): Promise<ApiServiceResult<ManagedUser>> {
    try {
      const body: Record<string, unknown> = {
        username: payload.username.trim(),
        full_name: payload.fullName.trim(),
        role: payload.role,
      };
      if (payload.password && payload.password.trim()) {
        body.password = payload.password;
      }

      const response = await apiRequest<BackendUserMutationResponse>(
        API_ENDPOINTS.users.detail(payload.id),
        {
          method: 'PUT',
          body,
        }
      );
      return {
        ok: true,
        data: mapBackendManagedUser(response.user),
      };
    } catch (error) {
      return { ok: false, error: toApiErrorPayload(error) };
    }
  },

  async toggleUserStatus(
    id: string,
    payload: ToggleUserStatusRequest
  ): Promise<ApiServiceResult<ManagedUser>> {
    try {
      const response = await apiRequest<BackendUserMutationResponse>(
        API_ENDPOINTS.users.updateStatus(id),
        {
          method: 'PATCH',
          body: {
            status: payload.status,
          },
        }
      );
      return {
        ok: true,
        data: mapBackendManagedUser(response.user),
      };
    } catch (error) {
      return { ok: false, error: toApiErrorPayload(error) };
    }
  },
};
