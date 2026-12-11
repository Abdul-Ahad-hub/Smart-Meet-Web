import { useEffect, useRef } from 'react';

export interface FaceMeshScores {
  attention: number;
  posture: number;
  hasFace: boolean;
}

export interface FaceBoundingBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface NormalizedLandmark {
  x: number;
  y: number;
  z?: number;
}

interface FaceMeshResults {
  multiFaceLandmarks?: NormalizedLandmark[][];
}

interface FaceMeshInstance {
  setOptions(options: Record<string, unknown>): void;
  onResults(callback: (results: FaceMeshResults) => void): void;
  send(input: { image: HTMLVideoElement | HTMLCanvasElement }): Promise<void>;
  close(): void;
}

type FaceMeshConstructor = new (config: {
  locateFile: (file: string) => string;
}) => FaceMeshInstance;

interface WindowWithFaceMesh extends Window {
  FaceMesh?: FaceMeshConstructor;
}

let faceMeshScriptPromise: Promise<void> | null = null;

export function loadFaceMeshScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  const win = window as WindowWithFaceMesh;
  if (win.FaceMesh) return Promise.resolve();
  if (faceMeshScriptPromise) return faceMeshScriptPromise;

  faceMeshScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-mediapipe-facemesh="true"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Failed to load FaceMesh script')),
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js';
    script.async = true;
    script.dataset.mediapipeFacemesh = 'true';
    script.onload = () => resolve();
    script.onerror = () => {
      faceMeshScriptPromise = null;
      reject(new Error('Failed to load FaceMesh script'));
    };
    document.head.appendChild(script);
  });

  return faceMeshScriptPromise;
}

export default function useFaceMesh(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  onScores?: (scores: FaceMeshScores) => void,
  faceBoxRef?: React.MutableRefObject<FaceBoundingBox | null>,
  enabled = true
) {
  const onScoresRef = useRef(onScores);
  onScoresRef.current = onScores;

  useEffect(() => {
    if (!enabled) {
      if (faceBoxRef) faceBoxRef.current = null;
      onScoresRef.current?.({ attention: 0, posture: 0, hasFace: false });
      return;
    }

    let isRunning = true;
    let rafId: number | null = null;
    let faceMeshInstance: FaceMeshInstance | null = null;
    let sending = false;

    const inputCanvas = document.createElement('canvas');
    inputCanvas.width = 320;
    inputCanvas.height = 240;
    const inputCtx = inputCanvas.getContext('2d', { willReadFrequently: false });

    const init = async () => {
      await loadFaceMeshScript();
      if (!isRunning) return;

      const FaceMeshCtor = (window as WindowWithFaceMesh).FaceMesh;
      if (!FaceMeshCtor) return;

      const faceMesh = new FaceMeshCtor({
        locateFile: (file: string) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
      });
      faceMeshInstance = faceMesh;

      faceMesh.setOptions({
        maxNumFaces: 1,
        refineLandmarks: false,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      faceMesh.onResults((results: FaceMeshResults) => {
        if (!isRunning) return;

        if (!results.multiFaceLandmarks?.length) {
          if (faceBoxRef) faceBoxRef.current = null;
          onScoresRef.current?.({ attention: 0, posture: 0, hasFace: false });
          return;
        }

        const lm = results.multiFaceLandmarks[0];
        const video = videoRef.current;

        if (faceBoxRef && video && video.videoWidth > 0 && video.videoHeight > 0) {
          let minX = 1;
          let minY = 1;
          let maxX = 0;
          let maxY = 0;
          for (const p of lm) {
            if (p.x < minX) minX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.x > maxX) maxX = p.x;
            if (p.y > maxY) maxY = p.y;
          }
          const pad = 0.2;
          faceBoxRef.current = {
            x: Math.max(0, minX - (maxX - minX) * pad) * video.videoWidth,
            y: Math.max(0, minY - (maxY - minY) * pad) * video.videoHeight,
            w: Math.max(1, (maxX - minX) * (1 + pad * 2) * video.videoWidth),
            h: Math.max(1, (maxY - minY) * (1 + pad * 2) * video.videoHeight),
          };
        }

        const leftEAR =
          Math.abs(lm[159].y - lm[145].y) / (Math.abs(lm[133].x - lm[33].x) || 1);
        const rightEAR =
          Math.abs(lm[386].y - lm[374].y) / (Math.abs(lm[362].x - lm[263].x) || 1);
        const eyeScore = Math.min(
          100,
          Math.max(0, (((leftEAR + rightEAR) / 2 - 0.15) / 0.2) * 100)
        );

        const faceWidth = lm[454].x - lm[234].x;
        const noseOffset = faceWidth > 0 ? (lm[1].x - lm[234].x) / faceWidth : 0.5;
        const yawScore = Math.min(
          100,
          Math.max(0, (1 - Math.abs(noseOffset - 0.5) / 0.25) * 100)
        );
        const attention = Math.round(eyeScore * 0.5 + yawScore * 0.5);

        const eyeSpanX = Math.abs(lm[33].x - lm[263].x);
        const tiltRatio = eyeSpanX > 0 ? Math.abs(lm[33].y - lm[263].y) / eyeSpanX : 0;
        const tiltScore = Math.min(100, Math.max(0, (1 - tiltRatio / 0.25) * 100));

        const faceHeight = Math.abs(lm[152].y - lm[10].y);
        const noseFromTop =
          faceHeight > 0 ? (lm[1].y - lm[10].y) / faceHeight : 0.55;
        const pitchScore = Math.min(
          100,
          Math.max(0, (1 - Math.abs(noseFromTop - 0.55) / 0.3) * 100)
        );

        const posture = Math.min(
          100,
          Math.round(tiltScore * 0.5 + pitchScore * 0.5) + 15
        );

        onScoresRef.current?.({ attention, posture, hasFace: true });
      });

      let lastSent = 0;
      const INTERVAL_MS = 400;

      const processFrame = async () => {
        if (!isRunning) return;

        const now = Date.now();
        const video = videoRef.current;
        if (
          !document.hidden &&
          !sending &&
          video &&
          video.readyState >= 2 &&
          video.videoWidth > 0 &&
          video.videoHeight > 0 &&
          now - lastSent >= INTERVAL_MS
        ) {
          lastSent = now;
          sending = true;
          try {
            if (inputCtx) {
              inputCtx.drawImage(video, 0, 0, inputCanvas.width, inputCanvas.height);
              await faceMesh.send({ image: inputCanvas });
            } else {
              await faceMesh.send({ image: video });
            }
          } catch {
            // Keep loop alive on transient frame decode errors
          } finally {
            sending = false;
          }
        }

        if (isRunning) {
          rafId = requestAnimationFrame(processFrame);
        }
      };

      rafId = requestAnimationFrame(processFrame);
    };

    init().catch((err) => console.error('[FaceMesh] Init failed:', err));

    return () => {
      isRunning = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (faceMeshInstance) {
        try {
          faceMeshInstance.close();
        } catch {
          // ignore close errors during teardown
        }
      }
    };
  }, [videoRef, faceBoxRef, enabled]);
}
