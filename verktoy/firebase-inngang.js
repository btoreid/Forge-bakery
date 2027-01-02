/* Inngangen for js/vendor/firebase.js. Bare det sky.js bruker er med, så pakken blir liten.
   Bygg på nytt med «npm run sdk» i verktoy/. Firestore Lite holder: appen er lokalt først
   og trenger verken sanntidslytting eller Firestores egen offline-lagring. */
export { initializeApp } from 'firebase/app';
export { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver,
  onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut, reauthenticateWithPopup, deleteUser, connectAuthEmulator } from 'firebase/auth';
export { getFirestore, connectFirestoreEmulator, collection, doc, getDoc, getDocs, setDoc, deleteDoc, runTransaction } from 'firebase/firestore/lite';
export { getStorage, connectStorageEmulator, ref, uploadBytes, getBlob, getMetadata, deleteObject, listAll } from 'firebase/storage';
/* Felles innlogging gjennom forgeas.no. Filen kopieres fra btoreid/forgeas og endres der. */
export { dorInn } from './dor.js';
export { getMessaging, getToken, deleteToken, isSupported } from 'firebase/messaging';
