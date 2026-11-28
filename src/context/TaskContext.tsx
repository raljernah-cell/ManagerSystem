import React, { createContext, useContext, useState, useEffect } from 'react';
import { Task } from '../types';
import { initialTasks } from '../data';
import { collection, getDocs, setDoc, doc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';

interface TaskContextType {
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
}

const TaskContext = createContext<TaskContextType | undefined>(undefined);

export const TaskProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load from Firebase on mount
  useEffect(() => {
    const loadTasks = async () => {
      try {
        const snapshot = await getDocs(collection(db, 'tasks'));
        if (snapshot.empty) {
          setTasks([]);
        } else {
          setTasks(snapshot.docs.map(d => d.data() as Task));
        }
      } catch (error) {
        console.error("Error loading tasks:", error);
      } finally {
        setIsLoaded(true);
      }
    };
    loadTasks();
  }, []);

  // Wrap setTasks to also sync to Firebase
  const handleSetTasks = (newTasks: React.SetStateAction<Task[]>) => {
    setTasks(prev => {
      const nextTasks = typeof newTasks === 'function' ? newTasks(prev) : newTasks;
      // Sync all to Firebase
      // For a production app we might only sync the changed ones,
      // but for this migration we'll sync the whole array via batch.
      const syncToFirebase = async () => {
        try {
          const currentSnap = await getDocs(collection(db, 'tasks'));
          const batch = writeBatch(db);
          
          const nextIds = new Set(nextTasks.map(t => t.id));
          
          currentSnap.docs.forEach(docSnap => {
              if (!nextIds.has(docSnap.id)) {
                  batch.delete(docSnap.ref);
              }
          });

          nextTasks.forEach(task => {
            batch.set(doc(db, 'tasks', task.id), task);
          });
          await batch.commit();
        } catch (error) {
          console.error("Error syncing tasks:", error);
        }
      };
      syncToFirebase();
      return nextTasks;
    });
  };

  return (
    <TaskContext.Provider value={{ tasks, setTasks: handleSetTasks }}>
      {isLoaded ? children : <div className="flex items-center justify-center h-screen">جاري تحميل البيانات...</div>}
    </TaskContext.Provider>
  );
};

export const useTasks = () => {
  const context = useContext(TaskContext);
  if (!context) {
    throw new Error('useTasks must be used within a TaskProvider');
  }
  return context;
};

