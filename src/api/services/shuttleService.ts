import type { ApiServiceResult, Shuttle } from '../../types/api';
import { apiRequest, toApiErrorPayload } from '../client';
import { API_ENDPOINTS } from '../config';
import { mapBackendShuttle, type BackendShuttleDto } from '../mappers';

interface BackendShuttleListResponse {
  count: number;
  results: BackendShuttleDto[];
  message?: string;
}

/**
 * Shuttle fleet monitoring service connected to Django REST Framework endpoints:
 * - GET /api/shuttles/
 * - GET /api/shuttles/{shuttle_id}/
 */
export const shuttleService = {
  async listShuttles(signal?: AbortSignal): Promise<ApiServiceResult<Shuttle[]>> {
    try {
      const response = await apiRequest<BackendShuttleListResponse>(
        API_ENDPOINTS.shuttles.list,
        { method: 'GET', signal }
      );
      return {
        ok: true,
        data: (response.results ?? []).map(mapBackendShuttle),
      };
    } catch (error) {
      return { ok: false, error: toApiErrorPayload(error) };
    }
  },

  async getShuttleById(
    id: string,
    signal?: AbortSignal
  ): Promise<ApiServiceResult<Shuttle>> {
    try {
      const response = await apiRequest<BackendShuttleDto>(
        API_ENDPOINTS.shuttles.detail(id),
        { method: 'GET', signal }
      );
      return {
        ok: true,
        data: mapBackendShuttle(response),
      };
    } catch (error) {
      return { ok: false, error: toApiErrorPayload(error) };
    }
  },
};
