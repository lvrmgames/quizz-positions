import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

// ⚠️ REMPLACE ce bloc par TON firebaseConfig (celui que tu as copié depuis Firebase)
const firebaseConfig = {
  apiKey: "AIzaSyBv0Yf0d1_6CoLXk8pL_hd35neSTkQ92Os",
  authDomain: "quizz-positions.firebaseapp.com",
  databaseURL: "https://quizz-positions-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "quizz-positions",
  storageBucket: "quizz-positions.firebasestorage.app",
  messagingSenderId: "592974004583",
  appId: "1:592974004583:web:cbe09b86b86198fd736fc2"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);