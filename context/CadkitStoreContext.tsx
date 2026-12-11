'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  CADKIT_DATA_UPDATED_EVENT,
  CADKIT_WORKSPACE_STORAGE_KEY,
  DEFAULT_WORKSPACE_STATE,
  DISPATCH_SLOT_IDS,
  getSlotNumber,
  notifyCadkitDataUpdated,
  sanitizeStoredWorkspace,
  type CadkitCouplings,
  type CadkitWorkspaceState,
  type DispatchSlotData,
  type DispatchSlotId,
  type StoredSlotStation,
  type StoredSlotVehicle,
  type WorkspaceMode,
} from '@/lib/workspaceSchema';
import { HoldToDeleteToastHost } from '@/components/HoldToDeleteButton';

export {
  CADKIT_DATA_UPDATED_EVENT,
  CADKIT_WORKSPACE_STORAGE_KEY,
  DISPATCH_SLOT_IDS,
  getSlotNumber,
  notifyCadkitDataUpdated,
  sanitizeStoredWorkspace,
  type CadkitCouplings,
  type CadkitWorkspaceState,
  type DispatchSlotData,
  type DispatchSlotId,
  type StoredSlotStation,
  type StoredSlotVehicle,
  type WorkspaceMode,
};

export interface CadkitStoreContextValue extends CadkitWorkspaceState {
  hydrated: boolean;
  dataRevision: number;
  activeSlot: DispatchSlotData | null;
  setActiveSlotId: (slotId: DispatchSlotId) => void;
  saveSlot: (slotId: DispatchSlotId, data: Omit<DispatchSlotData, 'id'>) => void;
  clearSlot: (slotId: DispatchSlotId) => void;
  renameSlot: (slotId: DispatchSlotId, newName: string) => void;
  setWorkspaceMode: (mode: WorkspaceMode) => void;
  setTutorialCompleted: (completed: boolean) => void;
  setCoupling: (key: keyof CadkitCouplings, enabled: boolean) => void;
  reloadFromStorage: () => void;
}

const CadkitStoreContext = createContext<CadkitStoreContextValue | null>(null);

export function CadkitStoreProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [state, setState] = useState<CadkitWorkspaceState>(
    DEFAULT_WORKSPACE_STATE
  );
  const [hydrated, setHydrated] = useState(false);
  const [dataRevision, setDataRevision] = useState(0);

  const readFromStorage = useCallback(() => {
    try {
      const raw = window.localStorage.getItem(CADKIT_WORKSPACE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setState(sanitizeStoredWorkspace(parsed));
      } else {
        setState(DEFAULT_WORKSPACE_STATE);
      }
    } catch {
      setState(DEFAULT_WORKSPACE_STATE);
    }
  }, []);

  // Hydrate cleanly on client mount
  useEffect(() => {
    const timer = window.setTimeout(() => {
      readFromStorage();
      setHydrated(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [readFromStorage]);

  // Listen to global backup/storage update events for immediate cross-tool sync
  useEffect(() => {
    const handleExternalUpdate = () => {
      readFromStorage();
      setDataRevision((prev) => prev + 1);
    };

    window.addEventListener(CADKIT_DATA_UPDATED_EVENT, handleExternalUpdate);
    return () => {
      window.removeEventListener(CADKIT_DATA_UPDATED_EVENT, handleExternalUpdate);
    };
  }, [readFromStorage]);

  // Persist every state change after hydration
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        CADKIT_WORKSPACE_STORAGE_KEY,
        JSON.stringify(state)
      );
    } catch {
      // Storage quota exceeded or unavailable
    }
  }, [state, hydrated]);

  const setActiveSlotId = useCallback((slotId: DispatchSlotId) => {
    setState((prev) => ({ ...prev, activeSlotId: slotId }));
  }, []);

  const saveSlot = useCallback(
    (slotId: DispatchSlotId, data: Omit<DispatchSlotData, 'id'>) => {
      setState((prev) => ({
        ...prev,
        activeSlotId: slotId,
        slots: {
          ...prev.slots,
          [slotId]: {
            ...data,
            id: slotId,
          },
        },
      }));
    },
    []
  );

  const clearSlot = useCallback((slotId: DispatchSlotId) => {
    setState((prev) => ({
      ...prev,
      slots: {
        ...prev.slots,
        [slotId]: null,
      },
    }));
  }, []);

  const renameSlot = useCallback((slotId: DispatchSlotId, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setState((prev) => {
      const existing = prev.slots[slotId];
      if (!existing) return prev;
      return {
        ...prev,
        slots: {
          ...prev.slots,
          [slotId]: {
            ...existing,
            name: trimmed,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const setWorkspaceMode = useCallback((mode: WorkspaceMode) => {
    setState((prev) => ({ ...prev, workspaceMode: mode }));
  }, []);

  const setTutorialCompleted = useCallback((completed: boolean) => {
    setState((prev) => ({ ...prev, tutorialCompleted: completed }));
  }, []);

  const setCoupling = useCallback(
    (key: keyof CadkitCouplings, enabled: boolean) => {
      setState((prev) => ({
        ...prev,
        couplings: {
          ...prev.couplings,
          [key]: enabled,
        },
      }));
    },
    []
  );

  const reloadFromStorage = useCallback(() => {
    readFromStorage();
    setDataRevision((prev) => prev + 1);
  }, [readFromStorage]);

  const value = useMemo<CadkitStoreContextValue>(
    () => ({
      ...state,
      hydrated,
      dataRevision,
      activeSlot: state.slots[state.activeSlotId],
      setActiveSlotId,
      saveSlot,
      clearSlot,
      renameSlot,
      setWorkspaceMode,
      setTutorialCompleted,
      setCoupling,
      reloadFromStorage,
    }),
    [
      state,
      hydrated,
      dataRevision,
      setActiveSlotId,
      saveSlot,
      clearSlot,
      renameSlot,
      setWorkspaceMode,
      setTutorialCompleted,
      setCoupling,
      reloadFromStorage,
    ]
  );

  return (
    <CadkitStoreContext.Provider value={value}>
      {children}
      <HoldToDeleteToastHost />
    </CadkitStoreContext.Provider>
  );
}

export function useCadkitStore(): CadkitStoreContextValue {
  const ctx = useContext(CadkitStoreContext);
  if (!ctx) {
    throw new Error('useCadkitStore muss innerhalb von CadkitStoreProvider genutzt werden.');
  }
  return ctx;
}
