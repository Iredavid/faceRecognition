import { Injectable, inject } from '@angular/core';
import { Firestore, collection, doc, getDoc, getDocs, setDoc } from '@angular/fire/firestore';

@Injectable({
  providedIn: 'root'
})
export class DataService {
db = inject(Firestore);
userId = 'user123'; // replace with logged-in user's UID or name
status = 'Initializing...';



  constructor() { }
  async saveEmbedding(direction: string, embedding: number[]) {
    const ref = doc(this.db, 'faceEmbeddings', this.userId);
    const snap = await getDoc(ref);
    let data = snap.exists() ? snap.data() : { name: this.userId, embeddings: {} };
    (data as any).embeddings[direction] = embedding;

    await setDoc(ref, data, { merge: true });
    this.status = `Saved ${direction} embedding`;
  }

  async loadKnownEmbeddings() {
    const ref = collection(this.db, 'faceEmbeddings');
    const snap = await getDocs(ref);
    const data:any =snap.docs.map(docSnap => docSnap.data());
    return data;
    }
  
  
}
