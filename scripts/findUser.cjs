const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs } = require('firebase/firestore');

const firebaseConfig = require('./firebaseClientConfig.cjs');

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function findUsers() {
  console.log('🔍 Querying users collection...');
  try {
    const colRef = collection(db, 'users');
    const snap = await getDocs(colRef);
    if (snap.empty) {
      console.log('No users found in database.');
      return;
    }
    
    snap.forEach(doc => {
      const data = doc.data();
      console.log(`- UID: ${doc.id} | Name: ${data.displayName || 'No Name'} | Email: ${data.email || 'No Email'} | XP: ${data.totalXP || 0}`);
    });
  } catch (error) {
    console.error('Error finding users:', error.message);
  }
}

findUsers();
