import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import '@tensorflow/tfjs-backend-webgl';
import * as tf from '@tensorflow/tfjs';
import { Camera } from '@mediapipe/camera_utils';
import { FaceMesh, Results } from '@mediapipe/face_mesh';
import * as HumanLib from '@vladmandic/human';
@Component({
  selector: 'app-face-reg',
  standalone: true,
  templateUrl: './face-reg.component.html',
  styleUrls: ['./face-reg.component.scss'],
})
export class FaceRegComponent implements OnInit {
  @ViewChild('video') videoRef!: ElementRef<HTMLVideoElement>;
  @ViewChild('overlay') overlayRef!: ElementRef<HTMLCanvasElement>;
  direction: 'FRONT' | 'LEFT' | 'RIGHT' | 'BACK' | 'UNKNOWN' = 'UNKNOWN';
  human: any;
  faceMesh!: FaceMesh;
  camera!: Camera;
  knownEmbeddings: { name: string; embedding: number[] }[] = [];
  lastBoxes: { x: number; y: number; w: number; h: number }[] = [];
  // frameCount = 0;
  status = 'Initializing...';
  logs: { name: string; direction: string; time: string }[] = [];

  async ngOnInit() {
    await tf.setBackend('webgl');
    await tf.ready();

    const humanConfig = {
      modelBasePath:
        'https://cdn.jsdelivr.net/npm/@vladmandic/human@3.3.6/models',
      backend: 'webgl' as any,
      warmup: 'face' as any,
      face: {
        enabled: true,
        detector: { rotation: true },
        mesh: { enabled: true },
        description: { enabled: true }, // produces 512D face embedding
      },
    };

    this.human = new HumanLib.Human(humanConfig);
    await this.human.load();
    await this.human.warmup();
    this.status = 'Human.js ready';

    // ✅ Setup Mediapipe FaceMesh
    this.faceMesh = new FaceMesh({
      locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
    });
    this.faceMesh.setOptions({
      maxNumFaces: 2,
      refineLandmarks: true,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    this.faceMesh.onResults((r) => this.onFaceResults(r));
    this.status = 'FaceMesh initialized';
    await this.startCamera();
  }

  private async startCamera() {
    const video = this.videoRef.nativeElement;
    this.camera = new Camera(video, {
      onFrame: async () => {
        await this.faceMesh.send({ image: video });
      },
      width: 640,
      height: 480,
    });
    this.camera.start();

    video.onloadedmetadata = () => {
      const canvas = this.overlayRef.nativeElement;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    };
  }

  private async onFaceResults(results: Results) {
    const video = this.videoRef.nativeElement;
    const canvas = this.overlayRef.nativeElement;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!results.multiFaceLandmarks?.length) return;

    // this.frameCount++;
    const landmarks = results?.multiFaceLandmarks;

    for (const face of landmarks) {
      const yaw = this.estimateYaw(face);
      this.direction = this.getDirectionFromYaw(yaw);
      const box = this.landmarksToBox(
        face,
        video.videoWidth,
        video.videoHeight
      );

      // Draw box
      ctx.strokeStyle = '#00FF00';
      ctx.lineWidth = 2;
      ctx.strokeRect(box.x, box.y, box.w, box.h);
      // Display direction
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(10, 10, 160, 30);
      ctx.fillStyle = '#0f0';
      ctx.font = '16px monospace';
      ctx.fillText(`Direction: ${this.direction}`, 20, 30);
      const cropped = await this.cropFace(video, box);
      const res = await this.human.detect(cropped); // ✅ embedding from Human.js
      if (res.face?.[0]?.embedding) {
        const emb = res.face[0].embedding;
        const match = this.compareWithDatabase(emb);
        const label = match ? match.name : 'Unknown';

        // Draw label
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(box.x, box.y - 22, 100, 20);
        ctx.fillStyle = '#0f0';
        ctx.font = '14px monospace';
        ctx.fillText(label, box.x + 4, box.y - 8);
      }
    }

    this.lastBoxes = landmarks.map((l) =>
      this.landmarksToBox(l, video.videoWidth, video.videoHeight)
    );
  }

  private landmarksToBox(
    landmarks: any[],
    vw: number,
    vh: number,
    scale = 1.2
  ) {
    const xs = landmarks.map((p) => p.x);
    const ys = landmarks.map((p) => p.y);
    const minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minY = Math.min(...ys),
      maxY = Math.max(...ys);
    let x = Math.floor(minX * vw);
    let y = Math.floor(minY * vh);
    let w = Math.ceil((maxX - minX) * vw);
    let h = Math.ceil((maxY - minY) * vh);
    const cx = x + w / 2,
      cy = y + h / 2;
    w = Math.floor(w * scale);
    h = Math.floor(h * scale);
    x = Math.max(0, cx - w / 2);
    y = Math.max(0, cy - h / 2);
    return { x, y, w, h };
  }

  private async cropFace(
    video: HTMLVideoElement,
    box: { x: number; y: number; w: number; h: number }
  ) {
    const off = document.createElement('canvas');
    off.width = 160;
    off.height = 160;
    const ctx = off.getContext('2d')!;
    ctx.drawImage(video, box.x, box.y, box.w, box.h, 0, 0, 160, 160);
    return off;
  }
  private estimateYaw(landmarks: any[]): number {
    const left = landmarks[234];  // left cheek
    const right = landmarks[454]; // right cheek
    const nose = landmarks[1];    // nose tip
    if (!left || !right || !nose) return 0;
  
    // Compute face center horizontally
    const faceCenterX = (left.x + right.x) / 2;
    const dx = nose.x - faceCenterX;
    const yaw = dx * 4000; // scale factor ~4000 gives degrees-like range
    return yaw;
  }

  private getDirectionFromYaw(yaw: number): 'FRONT' | 'LEFT' | 'RIGHT' {
    if (yaw < -50) return 'LEFT';   // nose moved left → person facing left
    if (yaw > 50) return 'RIGHT';   // nose moved right → person facing right
    return 'FRONT';
  }
  

  private compareWithDatabase(embedding: number[]) {
    const threshold = 0.6;
    let best = { name: 'Unknown', similarity: 0 };
    for (const known of this.knownEmbeddings) {
      const sim = this.human.match.similarity(embedding, known.embedding);
      if (sim > best.similarity && sim > threshold) {
        best = { name: known.name, similarity: sim };
      }
    }
    return best.similarity > threshold ? best : null;
  }
}
