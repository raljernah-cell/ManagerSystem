import React, { createContext, useContext, useState, useEffect } from 'react';
import { ArchiveItem } from '../types';
import { initialArchive } from '../data';
import { collection, getDocs, setDoc, doc, writeBatch, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';

interface ArchiveContextType {
  archiveItems: ArchiveItem[];
  addToArchive: (item: Omit<ArchiveItem, 'id' | 'archivedAt'>) => void;
  deleteArchiveItem: (id: string) => void;
}

const ArchiveContext = createContext<ArchiveContextType | undefined>(undefined);

export const ArchiveProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [archiveItems, setArchiveItems] = useState<ArchiveItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const loadArchive = async () => {
      try {
        const snapshot = await getDocs(collection(db, 'archive'));
        if (snapshot.empty) {
          setArchiveItems([]);
        } else {
          setArchiveItems(snapshot.docs.map(d => d.data() as ArchiveItem));
        }
      } catch (error) {
        console.error("Error loading archive:", error);
      } finally {
        setIsLoaded(true);
      }
    };
    loadArchive();
  }, []);

  const addToArchive = async (item: Omit<ArchiveItem, 'id' | 'archivedAt'>) => {
    const newItem: ArchiveItem = {
      ...item,
      id: Date.now().toString(),
      archivedAt: new Date().toISOString(),
    };
    setArchiveItems(prev => [newItem, ...prev]);
    
    try {
      await setDoc(doc(db, 'archive', newItem.id), newItem);
    } catch (e) {
      console.error("Error saving archive item", e);
    }
  };

  const deleteArchiveItem = async (id: string) => {
    setArchiveItems(prev => prev.filter(item => item.id !== id));
    try {
      await deleteDoc(doc(db, 'archive', id));
    } catch (e) {
      console.error("Error deleting archive item", e);
    }
  };

  return (
    <ArchiveContext.Provider value={{ archiveItems, addToArchive, deleteArchiveItem }}>
      {isLoaded ? children : null}
    </ArchiveContext.Provider>
  );
};

export const useArchive = () => {
  const context = useContext(ArchiveContext);
  if (!context) throw new Error('useArchive must be used within an ArchiveProvider');
  return context;
};

