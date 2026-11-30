import type {
  ApiServiceResult,
  DashboardStatistics,
  OccupancyHistoryPoint,
} from '../../types/api';
import { apiRequest, toApiErrorPayload } from '../client';
import { API_ENDPOINTS } from '../config';
import {
  mapBackendDashboardStats,
  mapBackendOccupancyPoint,
  type BackendDashboardStatsDto,
  type BackendOccupancyPointDto,
} from '../mappers';

interface BackendOccupancyHistoryResponse {
  count: number;
  results: BackendOccupancyPointDto[];
}

/**
 * Auditor dashboard statistics service connected to Django REST Framework endpoints:
 * - GET /api/dashboard/stats/
 * - GET /api/dashboard/occupancy-history/
 */
export const dashboardService = {
  async getDashboardStatistics(
    signal?: AbortSignal
  ): Promise<ApiServiceResult<DashboardStatistics>> {
    try {
      const response = await apiRequest<BackendDashboardStatsDto>(
        API_ENDPOINTS.dashboard.stats,
        { method: 'GET', signal }
      );
      return {
        ok: true,
        data: mapBackendDashboardStats(response),
      };
    } catch (error) {
      return { ok: false, error: toApiErrorPayload(error) };
    }
  },

  async getOccupancyHistory(
    signal?: AbortSignal
  ): Promise<ApiServiceResult<OccupancyHistoryPoint[]>> {
    try {
      const response = await apiRequest<BackendOccupancyHistoryResponse>(
        API_ENDPOINTS.dashboard.occupancyHistory,
        { method: 'GET', signal }
      );
      return {
        ok: true,
        data: (response.results ?? []).map(mapBackendOccupancyPoint),
      };
    } catch (error) {
      return { ok: false, error: toApiErrorPayload(error) };
    }
  },
};
