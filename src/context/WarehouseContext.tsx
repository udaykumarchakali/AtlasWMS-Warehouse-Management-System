import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { palletService, warehouseService } from '../api';
import { hasPermission } from '../auth/permissions';
import { calculateWarehouseOccupancy } from '../data/warehouseMapData';
import type {
  LoadPalletInput,
  LoadPalletResult,
  Pallet,
  UnloadPalletResult,
  WarehouseGridLocation,
  WarehouseOccupancyStats,
} from '../types/wms';
import { useAuth } from './AuthContext';

interface WarehouseContextValue {
  pallets: Pallet[];
  gridLocations: WarehouseGridLocation[];
  freeLocations: WarehouseGridLocation[];
  occupancyStats: WarehouseOccupancyStats;
  isLoadingWarehouse: boolean;
  warehouseError: string | null;
  isLoadingOperation: boolean;
  refreshWarehouseData: () => Promise<void>;
  loadPallet: (input: LoadPalletInput) => Promise<LoadPalletResult>;
  unloadPallet: (locationCode: string) => Promise<UnloadPalletResult>;
}

const WarehouseContext = createContext<WarehouseContextValue | undefined>(undefined);

export function WarehouseProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, isCheckingSession } = useAuth();
  const [gridLocations, setGridLocations] = useState<WarehouseGridLocation[]>([]);
  const [isLoadingWarehouse, setIsLoadingWarehouse] = useState(false);
  const [warehouseError, setWarehouseError] = useState<string | null>(null);
  const [isLoadingOperation, setIsLoadingOperation] = useState(false);
  const activeAbortRef = useRef<AbortController | null>(null);

  const refreshWarehouseData = useCallback(async () => {
    if (!isAuthenticated) return;

    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setIsLoadingWarehouse(true);
    setWarehouseError(null);

    const result = await warehouseService.getLocations(controller.signal);

    if (controller.signal.aborted) {
      return;
    }

    if (result.ok) {
      setGridLocations(result.data);
      setWarehouseError(null);
    } else if (result.error.code !== 'REQUEST_ABORTED') {
      setWarehouseError(result.error.message);
    }

    setIsLoadingWarehouse(false);
  }, [isAuthenticated]);

  useEffect(() => {
    if (isCheckingSession) return;

    if (!isAuthenticated || !user) {
      activeAbortRef.current?.abort();
      setGridLocations([]);
      setWarehouseError(null);
      setIsLoadingWarehouse(false);
      return;
    }

    void refreshWarehouseData();

    return () => {
      activeAbortRef.current?.abort();
    };
  }, [isAuthenticated, isCheckingSession, user?.id, refreshWarehouseData]);

  const pallets = useMemo<Pallet[]>(() => {
    const items: Pallet[] = [];
    for (const loc of gridLocations) {
      if (loc.kind === 'storage' && loc.pallet) {
        items.push(loc.pallet);
      }
    }
    return items;
  }, [gridLocations]);

  const freeLocations = useMemo(
    () =>
      gridLocations.filter(
        (loc) => loc.kind === 'storage' && loc.status === 'free'
      ),
    [gridLocations]
  );

  const occupancyStats = useMemo(
    () => calculateWarehouseOccupancy(gridLocations),
    [gridLocations]
  );

  const loadPallet = useCallback(
    async (input: LoadPalletInput): Promise<LoadPalletResult> => {
      if (!user || !hasPermission(user.role, 'load_pallet')) {
        return {
          ok: false,
          error: 'You do not have permission to load pallets.',
        };
      }

      setIsLoadingOperation(true);
      const result = await palletService.loadPallet({
        palletNumber: input.palletNumber.trim(),
        barcode: input.barcode.trim(),
        productName: input.productName.trim(),
        quantity: input.quantity,
        storageLocation: input.storageLocation.trim().toUpperCase(),
      });
      setIsLoadingOperation(false);

      if (!result.ok) {
        return {
          ok: false,
          error: result.error.message,
          fieldErrors: result.error.fieldErrors,
        };
      }

      const updatedLoc = result.data.location;
      setGridLocations((prev) => {
        if (prev.length === 0) return prev;
        return prev.map((loc) =>
          loc.code === updatedLoc.code ? updatedLoc : loc
        );
      });

      return { ok: true, pallet: result.data.pallet };
    },
    [user]
  );

  const unloadPallet = useCallback(
    async (locationCode: string): Promise<UnloadPalletResult> => {
      if (!user || !hasPermission(user.role, 'unload_pallet')) {
        return {
          ok: false,
          error: 'You do not have permission to unload pallets.',
        };
      }

      const normalizedCode = locationCode.trim().toUpperCase();
      setIsLoadingOperation(true);
      const result = await palletService.unloadPallet({
        storageLocation: normalizedCode,
      });
      setIsLoadingOperation(false);

      if (!result.ok) {
        return {
          ok: false,
          error: result.error.message,
        };
      }

      const updatedLoc = result.data.location;
      setGridLocations((prev) => {
        if (prev.length === 0) return prev;
        return prev.map((loc) =>
          loc.code === updatedLoc.code ? updatedLoc : loc
        );
      });

      return {
        ok: true,
        unloadedPallet: result.data.unloadedPallet,
        locationCode: result.data.locationCode,
      };
    },
    [user]
  );

  const value = useMemo<WarehouseContextValue>(
    () => ({
      pallets,
      gridLocations,
      freeLocations,
      occupancyStats,
      isLoadingWarehouse,
      warehouseError,
      isLoadingOperation,
      refreshWarehouseData,
      loadPallet,
      unloadPallet,
    }),
    [
      pallets,
      gridLocations,
      freeLocations,
      occupancyStats,
      isLoadingWarehouse,
      warehouseError,
      isLoadingOperation,
      refreshWarehouseData,
      loadPallet,
      unloadPallet,
    ]
  );

  return (
    <WarehouseContext.Provider value={value}>
      {children}
    </WarehouseContext.Provider>
  );
}

export function useWarehouse(): WarehouseContextValue {
  const context = useContext(WarehouseContext);
  if (!context) {
    throw new Error('useWarehouse must be used within a WarehouseProvider');
  }
  return context;
}
