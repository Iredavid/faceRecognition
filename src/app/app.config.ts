import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { initializeApp, provideFirebaseApp } from '@angular/fire/app';
import { getFirestore, provideFirestore } from '@angular/fire/firestore';
import { routes } from './app.routes';
const firebaseConfig = {
  apiKey: "AIzaSyAfGFOk5huL2JLTK7zRqimZp37HGHyddMg",
  authDomain: "telephysician.firebaseapp.com",
  projectId: "telephysician",
  storageBucket: "telephysician.firebasestorage.app",
  messagingSenderId: "321893637783",
  appId: "1:321893637783:web:c1cd364b420d85017813d2"
};
export const appConfig: ApplicationConfig = {
  providers: [provideZoneChangeDetection({ eventCoalescing: true }), provideRouter(routes),
    provideFirebaseApp(() => initializeApp(firebaseConfig)),
  provideFirestore(() => getFirestore()),
  ],


};
