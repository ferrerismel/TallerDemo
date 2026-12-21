import type { WorkshopDataset } from '../models/types';

export interface WorkshopRepository {
  load(): WorkshopDataset | null;
  save(dataset: WorkshopDataset): void;
  clear(): void;
}

const STORAGE_KEY = 'autoworkshop_pro_dataset_v1';
export const CURRENT_DATASET_VERSION = 1;

export class LocalStorageWorkshopRepository implements WorkshopRepository {
  load(): WorkshopDataset | null {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<WorkshopDataset>;
      if (!parsed || parsed.version !== CURRENT_DATASET_VERSION || !Array.isArray(parsed.workOrders)) {
        return null;
      }
      // Ensure idioma exists for backwards compatibility with older saved states
      if (parsed.config && !parsed.config.idioma) {
        parsed.config.idioma = 'es';
      }
      return parsed as WorkshopDataset;
    } catch {
      return null;
    }
  }

  save(dataset: WorkshopDataset): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(dataset));
    } catch {
      // Ignore storage quota errors in restricted browsing modes
    }
  }

  clear(): void {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}

export const workshopRepository: WorkshopRepository = new LocalStorageWorkshopRepository();
