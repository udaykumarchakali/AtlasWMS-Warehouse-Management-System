import type {
  ApiServiceResult,
  LoadPalletRequest,
  Pallet,
  PalletQueryParams,
  UnloadPalletRequest,
  UnloadPalletResponse,
  WarehouseLocation,
} from '../../types/api';
import { apiRequest, toApiErrorPayload } from '../client';
import { API_ENDPOINTS } from '../config';
import {
  mapBackendLocation,
  mapBackendPallet,
  type BackendLocationDto,
  type BackendPalletDto,
} from '../mappers';

interface BackendPalletListResponse {
  count: number;
  results: BackendPalletDto[];
  message?: string;
}

interface BackendLoadPalletResponse {
  message: string;
  pallet: BackendPalletDto;
  location: BackendLocationDto;
}

interface BackendUnloadPalletResponse {
  message: string;
  unloaded_pallet: BackendPalletDto;
  location: BackendLocationDto;
}

export interface LoadPalletApiData {
  pallet: Pallet;
  location: WarehouseLocation;
  message: string;
}

export interface UnloadPalletApiData extends UnloadPalletResponse {
  location: WarehouseLocation;
  message: string;
}

/**
 * Pallet inventory & load/unload service connected to Django REST Framework endpoints:
 * - GET  /api/pallets/?search=&storage_location=&status=
 * - GET  /api/pallets/{id}/
 * - POST /api/pallets/load/
 * - POST /api/pallets/unload/
 */
export const palletService = {
  async listPallets(
    params?: PalletQueryParams,
    signal?: AbortSignal
  ): Promise<ApiServiceResult<Pallet[]>> {
    try {
      const response = await apiRequest<BackendPalletListResponse>(
        API_ENDPOINTS.pallets.list,
        {
          method: 'GET',
          params: {
            search: params?.search?.trim() || undefined,
            storage_location:
              params?.storageLocation && params.storageLocation !== 'all'
                ? params.storageLocation
                : undefined,
            status:
              params?.status && params.status !== 'all'
                ? params.status
                : undefined,
          },
          signal,
        }
      );

      return {
        ok: true,
        data: (response.results ?? []).map((item) => mapBackendPallet(item)),
      };
    } catch (error) {
      return { ok: false, error: toApiErrorPayload(error) };
    }
  },

  async getPalletById(
    id: string,
    signal?: AbortSignal
  ): Promise<ApiServiceResult<Pallet>> {
    try {
      const response = await apiRequest<BackendPalletDto>(
        API_ENDPOINTS.pallets.detail(id),
        { method: 'GET', signal }
      );
      return {
        ok: true,
        data: mapBackendPallet(response),
      };
    } catch (error) {
      return { ok: false, error: toApiErrorPayload(error) };
    }
  },

  async loadPallet(
    payload: LoadPalletRequest
  ): Promise<ApiServiceResult<LoadPalletApiData>> {
    try {
      const response = await apiRequest<BackendLoadPalletResponse>(
        API_ENDPOINTS.pallets.load,
        {
          method: 'POST',
          body: {
            pallet_number: payload.palletNumber.trim(),
            barcode: payload.barcode.trim(),
            item_name: payload.productName.trim(),
            quantity: payload.quantity,
            storage_location: payload.storageLocation.trim().toUpperCase(),
          },
        }
      );

      return {
        ok: true,
        data: {
          pallet: mapBackendPallet(response.pallet),
          location: mapBackendLocation(response.location),
          message: response.message,
        },
      };
    } catch (error) {
      return { ok: false, error: toApiErrorPayload(error) };
    }
  },

  async unloadPallet(
    payload: UnloadPalletRequest
  ): Promise<ApiServiceResult<UnloadPalletApiData>> {
    const normalizedLocation = payload.storageLocation.trim().toUpperCase();
    try {
      const response = await apiRequest<BackendUnloadPalletResponse>(
        API_ENDPOINTS.pallets.unload,
        {
          method: 'POST',
          body: {
            storage_location: normalizedLocation,
          },
        }
      );

      return {
        ok: true,
        data: {
          unloadedPallet: mapBackendPallet(response.unloaded_pallet, normalizedLocation),
          locationCode: normalizedLocation,
          location: mapBackendLocation(response.location),
          message: response.message,
        },
      };
    } catch (error) {
      return { ok: false, error: toApiErrorPayload(error) };
    }
  },
};
