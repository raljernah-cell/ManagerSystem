import { db } from './src/firebase';
import { collection, getDocs, deleteDoc, doc } from 'firebase/firestore';

async function clearCollections() {
  const collections = [
    'tasks', 
    'employees', 
    'risks', 
    'meetings', 
    'correspondence', 
    'archive', 
    'departments', 
    'records', 
    'actionPlans'
  ];
  
  for (const collName of collections) {
    console.log(`Clearing ${collName}...`);
    try {
      const snapshot = await getDocs(collection(db, collName));
      let count = 0;
      for (const docSnap of snapshot.docs) {
        await deleteDoc(docSnap.ref);
        count++;
      }
      console.log(`Deleted ${count} documents from ${collName}`);
    } catch (e) {
      console.error(`Error clearing ${collName}:`, e);
    }
  }

  // Also reset settings to default
  try {
    console.log('Resetting settings...');
    await deleteDoc(doc(db, 'settings', 'global'));
    console.log('Settings reset to default.');
  } catch (e) {
    console.error('Error resetting settings:', e);
  }
}

clearCollections().then(() => {
  console.log('Done clearing database!');
  process.exit(0);
});
