import { useState, useEffect } from 'react';
import { collection, getDocs, doc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { sanitizeForFirestore } from '../utils/sanitizeFirestore';

export function useFirestoreCollection<T extends { id: string }>(
  collectionName: string,
  initialData: T[] = []
) {
  const [data, setData] = useState<T[]>(initialData);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
      try {
        const snapshot = await getDocs(collection(db, collectionName));
        if (isMounted) {
          if (snapshot.empty) {
            setData(initialData);
            // Optionally seed initial data if collection is empty
            if (initialData && initialData.length > 0) {
              try {
                const batch = writeBatch(db);
                initialData.forEach(item => {
                  batch.set(doc(db, collectionName, item.id), sanitizeForFirestore(item));
                });
                await batch.commit();
              } catch (seedErr) {
                console.warn(`Could not seed initial data for ${collectionName}:`, seedErr);
              }
            }
          } else {
            setData(snapshot.docs.map(docSnap => docSnap.data() as T));
          }
        }
      } catch (error) {
        console.warn(`Firestore loading fallback for ${collectionName}:`, error);
        if (isMounted) {
          setData(initialData);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [collectionName]);

  const updateData = async (newData: T[] | ((prev: T[]) => T[])) => {
    const rawNextData = typeof newData === 'function' ? (newData as Function)(data) : newData;
    const nextData = (rawNextData || []).map(item => sanitizeForFirestore(item));
    setData(nextData);

    try {
      const currentSnap = await getDocs(collection(db, collectionName));
      const batch = writeBatch(db);
      
      const nextIds = new Set(nextData.map(item => item.id));
      
      currentSnap.docs.forEach(docSnap => {
        if (!nextIds.has(docSnap.id)) {
          batch.delete(docSnap.ref);
        }
      });

      nextData.forEach(item => {
        const sanitizedItem = sanitizeForFirestore(item);
        batch.set(doc(db, collectionName, item.id), sanitizedItem);
      });
      await batch.commit();
    } catch (error) {
      console.warn(`Error saving collection ${collectionName} to Firestore:`, error);
    }
  };

  return { data, updateData, isLoading };
}

