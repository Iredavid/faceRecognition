import {
  Component,
  ElementRef,
  OnInit,
  ViewChild,
  inject,
} from '@angular/core';
import { Camera } from '@mediapipe/camera_utils';
import { FaceMesh } from '@mediapipe/face_mesh';
import { DataService } from '../data.service';
import * as HumanLib from '@vladmandic/human';

@Component({
  selector: 'app-face-verify',
  imports: [],
  templateUrl: './face-verify.component.html',
  styleUrl: './face-verify.component.scss',
})
export class FaceVerifyComponent implements OnInit {
  @ViewChild('video') videoRef!: ElementRef<HTMLVideoElement>;
  @ViewChild('overlay') overlayRef!: ElementRef<HTMLCanvasElement>;
  direction: 'FRONT' | 'LEFT' | 'RIGHT' | 'BACK' | 'UNKNOWN' = 'UNKNOWN';
  human: any;
  faceMesh!: FaceMesh;
  camera!: Camera;
  lastBoxes: { x: number; y: number; w: number; h: number }[] = [];
  status = 'Initializing...';
  dataService = inject(DataService);

  async ngOnInit(): Promise<void> {
    const humanConfig = {
      modelBasePath:
        'https://cdn.jsdelivr.net/npm/@vladmandic/human@3.3.6/models',
      backend: 'webgl' as any,
      warmup: 'face' as any,
      face: {
        enabled: true,
        detector: { rotation: true },
        mesh: { enabled: false },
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
  private onFaceResults(results: any) {
    const video = this.videoRef.nativeElement;
    const canvas = this.overlayRef.nativeElement;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!results.multiFaceLandmarks?.length) {
      this.lastBoxes = [];
      return;
    }
    // Take first face
    const landmarks = results.multiFaceLandmarks[0];
    const yaw = this.estimateYaw(landmarks);
    this.direction = this.getDirectionFromYaw(yaw);
    const xs = landmarks.map((l: any) => l.x);
    const ys = landmarks.map((l: any) => l.y);
    const minX = Math.min(...xs) * video.videoWidth;
    const maxX = Math.max(...xs) * video.videoWidth;
    const minY = Math.min(...ys) * video.videoHeight;
    const maxY = Math.max(...ys) * video.videoHeight;
    const box = {
      x: minX,
      y: minY,
      w: maxX - minX,
      h: maxY - minY,
    };

    this.lastBoxes = [box];

    // Optional: draw box overlay
    ctx.strokeStyle = '#00ff00';
    ctx.lineWidth = 2;
    ctx.strokeRect(box.x, box.y, box.w, box.h);
    // Display direction
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(10, 10, 160, 30);
    ctx.fillStyle = '#0f0';
    ctx.font = '16px monospace';
    ctx.fillText(`Direction: ${this.direction}`, 20, 30);
  }

  async register(direction: 'FRONT' | 'LEFT' | 'RIGHT' | 'BACK') {
    if(this.direction !== direction) {
      this.status = `Please face ${direction} side`;
      return;
    }
    this.status = `Capturing ${direction} face...`;

    const video = this.videoRef.nativeElement;
    if (!this.lastBoxes.length) {
      this.status = 'No face detected';
      return;
    }

    // Take the most recent face box
    const box = this.lastBoxes[0];
    const cropped = await this.cropFace(video, box);

    // Detect embedding using Human.js
    const result = await this.human.detect(cropped);
    const embedding = result.face?.[0]?.embedding;
    if (!embedding) {
      this.status = 'Could not generate embedding';
      return;
    }

    // Save to Firebase
    await this.dataService.saveEmbedding(direction.toLowerCase(), embedding);

    this.status = `✅ Registered ${direction} face`;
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
}
