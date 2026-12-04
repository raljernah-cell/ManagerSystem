import React, { createContext, useContext, useState, useEffect } from 'react';
import { ArchiveItem } from '../types';
import { deleteArchiveItem as deleteArchiveItemRequest, loadArchiveItems } from '../api/archive';

interface ArchiveContextType {
  archiveItems: ArchiveItem[];
  deleteArchiveItem: (id: string) => void;
}

const ArchiveContext = createContext<ArchiveContextType | undefined>(undefined);

/**
 * Archive list from PostgreSQL (`GET /archive`). The access token may still be
 * missing while the session is restoring; the client refreshes it once, and a
 * signed-out visitor simply gets an empty archive.
 */
export const ArchiveProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [archiveItems, setArchiveItems] = useState<ArchiveItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    loadArchiveItems()
      .then((items) => {
        if (active) setArchiveItems(items);
      })
      .catch((error) => {
        console.error('Error loading archive:', error);
        if (active) setArchiveItems([]);
      })
      .finally(() => {
        if (active) setIsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const deleteArchiveItem = async (id: string) => {
    setArchiveItems((prev) => prev.filter((item) => item.id !== id));
    try {
      await deleteArchiveItemRequest(id);
    } catch (error) {
      console.error('Error deleting archive item', error);
    }
  };

  return (
    <ArchiveContext.Provider value={{ archiveItems, deleteArchiveItem }}>
      {isLoaded ? children : null}
    </ArchiveContext.Provider>
  );
};

export const useArchive = () => {
  const context = useContext(ArchiveContext);
  if (!context) throw new Error('useArchive must be used within an ArchiveProvider');
  return context;
};
