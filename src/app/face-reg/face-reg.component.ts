import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import * as faceapi from '@vladmandic/face-api';
@Component({
  selector: 'app-face-reg',
  imports: [],
  templateUrl: './face-reg.component.html',
  styleUrl: './face-reg.component.scss',
})
export class FaceRegComponent implements OnInit {
  logs: { name: string; time: string }[] = [];
  knownFaces: any[] = [];
  matcher!: faceapi.FaceMatcher;

  status = 'Loading models...';
  @ViewChild('video') videoRef!: ElementRef<HTMLVideoElement>;
  @ViewChild('overlay') overlayRef!: ElementRef<HTMLCanvasElement>;

  async ngOnInit(): Promise<void> {
  
await faceapi.tf.ready();

    await this.loadModels();
    await this.startCamera();
    this.knownFaces = await this.loadKnownFaces();
    this.matcher = this.loadMatcher();
    this.detectLoop();
  }

  async loadModels() {
    this.status = 'Loading models...';
    const modelUrl = '/models';
    await faceapi.nets.tinyFaceDetector.loadFromUri(modelUrl);
    // await faceapi.nets.ssdMobilenetv1.loadFromUri(modelUrl);
    await faceapi.nets.faceLandmark68Net.loadFromUri(modelUrl);
    await faceapi.nets.faceRecognitionNet.loadFromUri(modelUrl);
    this.status = 'Loaded models...';
  }
  async startCamera() {
    const video = this.videoRef.nativeElement;
    const stream = await navigator.mediaDevices.getUserMedia({ video: {} });
    video.srcObject = stream;
    this.status = 'Starting scan...';
  }

  async loadKnownFaces() {
    const names = ['ire', 'faith'];
    const results = [];
    for (const name of names) {
      const img = await faceapi.fetchImage(`/${name}.jpeg`);
      const detections = await faceapi
        .detectSingleFace(img)
        .withFaceLandmarks()
        .withFaceDescriptor();
      if (detections) results.push({ name, descriptor: detections.descriptor });
    }

    this.status = 'Known faces loaded.';
    return results;
  }

  loadMatcher() {
    const labeledDescriptors = this.knownFaces.map(
      (face) => new faceapi.LabeledFaceDescriptors(face.name, [face.descriptor])
    );
    return new faceapi.FaceMatcher(labeledDescriptors, 0.5);
  }

  async detectLoop() {
    const { width, height } = this.videoRef.nativeElement;
    const canvas = this.overlayRef.nativeElement;
    const displaySize = { width: width, height: height };
    faceapi.matchDimensions(canvas, displaySize);

    const detectionIntervalId = setInterval(async () => {
      const detections = await faceapi
        .detectAllFaces(this.videoRef.nativeElement, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptors();
      const resized = faceapi.resizeResults(detections, displaySize);
      const ctx = canvas.getContext('2d');
      ctx!.clearRect(0, 0, canvas.width, canvas.height);
      faceapi.draw.drawDetections(canvas, resized);
      // faceapi.draw.drawFaceLandmarks(canvas, resized);
      for (const det of resized) {
        const best = this.getBestMatch(det.descriptor);
        console.log(best);
        if (best) {
          this.status = `${best} detected at ${new Date().toLocaleTimeString()}`;
          this.logs.unshift({
            name: best,
            time: new Date().toLocaleTimeString(),
          });
        } else {
          this.status = `Unknown face detected at ${new Date().toLocaleTimeString()}`;
          this.logs.unshift({
            name: 'unknown',
            time: new Date().toLocaleTimeString(),
          });
        }
      }
      // if (this.logs.length >= 5) {
      //   clearInterval(detectionIntervalId);
      // }
    }, 2000);
  }

  getBestMatch(descriptor: Float32Array) {
    const bestMatch = this.matcher.findBestMatch(descriptor);
    console.log(bestMatch);
    if (bestMatch.label === 'unknown') {
      return null;
    } else {
      return bestMatch.label;
    }
  }
}
