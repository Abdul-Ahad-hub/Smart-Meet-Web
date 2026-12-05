import { useCallback, useEffect, useRef } from 'react';
import type { FaceBoundingBox } from './FaceMesh';

interface DeepProcessOptions {
  userId: number;
  meetingId?: number;
  durationSeconds?: number;
  framesPerSecond?: number;
  cropSize?: number;
  faceBoxRef?: React.MutableRefObject<FaceBoundingBox | null>;
  isCameraOff?: boolean;
}

export default function useDeepProcess(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  apiUrl: string,
  options: DeepProcessOptions
) {
  const {
    userId,
    meetingId,
    durationSeconds = 10,
    framesPerSecond = 6,
    cropSize = 224,
    faceBoxRef,
    isCameraOff = false,
  } = options;

  const isRunningRef = useRef(false);
  const cameraOffRef = useRef(isCameraOff);
  cameraOffRef.current = isCameraOff;

  const captureFrame = useCallback(
    (
      canvas: HTMLCanvasElement,
      ctx: CanvasRenderingContext2D,
      video: HTMLVideoElement
    ): Promise<Blob | null> => {
      return new Promise((resolve) => {
        if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
          resolve(null);
          return;
        }

        const box = faceBoxRef?.current;
        if (box && box.w > 10 && box.h > 10) {
          const sx = Math.max(0, Math.min(video.videoWidth - 1, box.x));
          const sy = Math.max(0, Math.min(video.videoHeight - 1, box.y));
          const sw = Math.min(video.videoWidth - sx, box.w);
          const sh = Math.min(video.videoHeight - sy, box.h);
          if (sw > 0 && sh > 0) {
            ctx.drawImage(video, sx, sy, sw, sh, 0, 0, cropSize, cropSize);
          } else {
            ctx.drawImage(video, 0, 0, cropSize, cropSize);
          }
        } else {
          ctx.drawImage(video, 0, 0, cropSize, cropSize);
        }

        canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.85);
      });
    },
    [cropSize, faceBoxRef]
  );

  const stop = useCallback(() => {
    isRunningRef.current = false;
  }, []);

  const start = useCallback(async () => {
    if (isRunningRef.current || cameraOffRef.current) return;
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0) return;
    if (!userId || !meetingId) return;

    isRunningRef.current = true;

    try {
      const canvas = document.createElement('canvas');
      canvas.width = cropSize;
      canvas.height = cropSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const frames: Blob[] = [];
      const totalFrames = durationSeconds * framesPerSecond;
      const intervalMs = Math.max(100, Math.round(1000 / framesPerSecond));

      for (let i = 0; i < totalFrames; i++) {
        if (!isRunningRef.current || cameraOffRef.current) break;
        const currentVideo = videoRef.current;
        if (!currentVideo || currentVideo.readyState < 2 || currentVideo.videoWidth === 0) {
          break;
        }
        const frame = await captureFrame(canvas, ctx, currentVideo);
        if (frame) frames.push(frame);
        if (i < totalFrames - 1 && isRunningRef.current) {
          await new Promise((r) => setTimeout(r, intervalMs));
        }
      }

      if (!isRunningRef.current || frames.length === 0) return;

      const formData = new FormData();
      formData.append('user_id', String(userId));
      formData.append('meeting_id', String(meetingId));
      frames.forEach((blob, i) => {
        formData.append('frames', blob, `frame_${String(i).padStart(4, '0')}.jpg`);
      });

      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      await fetch(apiUrl, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });
    } catch (err) {
      console.warn('[DeepProcess] Upload skipped/failed:', err);
    } finally {
      isRunningRef.current = false;
    }
  }, [
    videoRef,
    apiUrl,
    userId,
    meetingId,
    durationSeconds,
    framesPerSecond,
    cropSize,
    captureFrame,
  ]);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return { start, stop };
}
