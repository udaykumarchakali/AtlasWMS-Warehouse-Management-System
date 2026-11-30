import {
  calculateWarehouseOccupancy,
  STORAGE_LOCATION_CODES,
  TRANSFER_POINT_CODE,
} from '../../data/warehouseMapData';
import type {
  ApiServiceResult,
  WarehouseLocation,
  WarehouseOccupancyStats,
} from '../../types/api';
import { apiRequest, toApiErrorPayload } from '../client';
import { API_ENDPOINTS } from '../config';
import { mapBackendLocation, type BackendLocationDto } from '../mappers';

/**
 * Warehouse map and storage bay service connected to Django REST Framework endpoints:
 * - GET /api/warehouse/locations/
 * - GET /api/warehouse/locations/{code}/
 */
export const warehouseService = {
  getOccupancyStats(locations: WarehouseLocation[]): WarehouseOccupancyStats {
    return calculateWarehouseOccupancy(locations);
  },

  getStorageLocationCodes(): string[] {
    return [...STORAGE_LOCATION_CODES];
  },

  getTransferPointCode(): string {
    return TRANSFER_POINT_CODE;
  },

  async getLocations(signal?: AbortSignal): Promise<ApiServiceResult<WarehouseLocation[]>> {
    try {
      const response = await apiRequest<BackendLocationDto[]>(
        API_ENDPOINTS.warehouse.locations,
        { method: 'GET', signal }
      );
      return {
        ok: true,
        data: response.map(mapBackendLocation),
      };
    } catch (error) {
      return { ok: false, error: toApiErrorPayload(error) };
    }
  },

  async getLocationByCode(
    code: string,
    signal?: AbortSignal
  ): Promise<ApiServiceResult<WarehouseLocation>> {
    const normalized = code.trim().toUpperCase();
    try {
      const response = await apiRequest<BackendLocationDto>(
        API_ENDPOINTS.warehouse.locationDetail(normalized),
        { method: 'GET', signal }
      );
      return {
        ok: true,
        data: mapBackendLocation(response),
      };
    } catch (error) {
      return { ok: false, error: toApiErrorPayload(error) };
    }
  },
};
