
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Stars } from '@react-three/drei';
import * as THREE from 'three';
import {
  FilesetResolver,
  GestureRecognizer,
} from '@mediapipe/tasks-vision';

// ======================================================
// TYPES
// ======================================================

type Point = { x: number; y: number };

type Landmark = {
  x: number;
  y: number;
  z?: number;
};

type GestureResult = {
  landmarks?: Landmark[][];
  gestures?: Array<Array<{
    categoryName?: string;
    score?: number;
  }>>;
};

type HandMode = 'DRAW' | 'ERASE' | 'IDLE' | 'SEARCHING';

type RGBColor = {
  name: string;
  value: string;
};

const COLORS: RGBColor[] = [
  { name: 'Ice', value: '#e8f7ff' },
  { name: 'Cyan', value: '#50e6ff' },
  { name: 'Blue', value: '#6685ff' },
  { name: 'Purple', value: '#b47aff' },
  { name: 'Pink', value: '#ff6db5' },
  { name: 'Red', value: '#ff5964' },
  { name: 'Orange', value: '#ffab60' },
  { name: 'Yellow', value: '#ffe66d' },
  { name: 'Green', value: '#75ffb1' },
];

const WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';

const MODEL_URL = '/models/gesture_recognizer.task';

// ======================================================
// BACKGROUND
// ======================================================

function AmbientScene() {
  const orb = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!orb.current) return;
    orb.current.rotation.y = clock.elapsedTime * 0.06;
    orb.current.rotation.x = Math.sin(clock.elapsedTime * 0.15) * 0.08;
  });

  return (
    <>
      <color attach="background" args={['#070811']} />
      <Stars radius={90} depth={60} count={1800} factor={2.5} fade speed={0.35} />
      <ambientLight intensity={0.5} />
      <pointLight position={[5, 5, 5]} intensity={30} color="#7257ff" />
      <pointLight position={[-5, -3, -5]} intensity={20} color="#26cfff" />
      <group ref={orb}>
        <Float speed={1} rotationIntensity={0.15} floatIntensity={0.4}>
          <mesh position={[0, 0, -12]}>
            <icosahedronGeometry args={[4, 2]} />
            <meshBasicMaterial
              color="#15142c"
              wireframe
              transparent
              opacity={0.28}
            />
          </mesh>
        </Float>
      </group>
    </>
  );
}

// ======================================================
// HELPERS
// ======================================================

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function smoothPoint(
  previous: Point | null,
  current: Point,
  alpha = 0.45
): Point {
  if (!previous) return current;

  return {
    x: previous.x + (current.x - previous.x) * alpha,
    y: previous.y + (current.y - previous.y) * alpha,
  };
}

function isFingerExtended(
  landmarks: Landmark[],
  tip: number,
  pip: number
) {
  // MediaPipe image coordinates: smaller Y means higher in the image.
  return landmarks[tip].y < landmarks[pip].y - 0.015;
}

function classifyHand(landmarks: Landmark[]) {
  if (landmarks.length < 21) return 'IDLE';

  const index = isFingerExtended(landmarks, 8, 6);
  const middle = isFingerExtended(landmarks, 12, 10);
  const ring = isFingerExtended(landmarks, 16, 14);
  const pinky = isFingerExtended(landmarks, 20, 18);

  const thumbIndexDistance = distance(
    landmarks[4],
    landmarks[8]
  );

  // Pinch: thumb and index finger touch.
  if (thumbIndexDistance < 0.065) {
    return 'ERASE';
  }

  // Open palm: all four fingers are extended.
  if (index && middle && ring && pinky) {
    return 'IDLE';
  }

  // Index only: draw.
  if (index && !middle && !ring && !pinky) {
    return 'DRAW';
  }

  // Closed fist: erase.
  if (!index && !middle && !ring && !pinky) {
    return 'ERASE';
  }

  return 'IDLE';
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message || error.name;
  if (typeof error === 'string') return error;

  if (error instanceof Event) {
    const target = error.target as HTMLMediaElement | null;
    return target?.error?.message || `Media error: ${error.type}`;
  }

  return 'Unknown camera or model error.';
}

// ======================================================
// MAIN COMPONENT
// ======================================================

export default function LivingCanvas() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const debugRef = useRef<HTMLCanvasElement>(null);

  const recognizerRef = useRef<GestureRecognizer | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const rafRef = useRef<number | null>(null);
  const cameraOnRef = useRef(false);
  const initializingRef = useRef(false);
  const lastVideoTimeRef = useRef(-1);

  const previousPointRef = useRef<Point | null>(null);
  const smoothedPointRef = useRef<Point | null>(null);

  const colorRef = useRef(COLORS[1].value);
  const brushRef = useRef(4);
  const modeRef = useRef<HandMode>('SEARCHING');
  const debugRefEnabled = useRef(false);

  const drawingRef = useRef(false);
  const pointerDrawingRef = useRef(false);

  const [selectedColor, setSelectedColor] = useState(COLORS[1].value);
  const [brushSize, setBrushSize] = useState(4);

  const [cameraOn, setCameraOn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const [handDetected, setHandDetected] = useState(false);
  const [mode, setMode] = useState<HandMode>('SEARCHING');
  const [gestureName, setGestureName] = useState('None');
  const [debugMode, setDebugMode] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    colorRef.current = selectedColor;
  }, [selectedColor]);

  useEffect(() => {
    brushRef.current = brushSize;
  }, [brushSize]);

  useEffect(() => {
    debugRefEnabled.current = debugMode;
  }, [debugMode]);

  // ====================================================
  // CANVAS SETUP
  // ====================================================

  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }, []);

  useEffect(() => {
    setupCanvas();

    const observer = new ResizeObserver(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const oldCanvas = document.createElement('canvas');
      oldCanvas.width = canvas.width;
      oldCanvas.height = canvas.height;

      const oldCtx = oldCanvas.getContext('2d');
      if (oldCtx) oldCtx.drawImage(canvas, 0, 0);

      setupCanvas();

      const ctx = canvas.getContext('2d');
      const rect = canvas.getBoundingClientRect();

      if (!ctx) return;

      ctx.drawImage(
        oldCanvas,
        0,
        0,
        oldCanvas.width,
        oldCanvas.height,
        0,
        0,
        rect.width,
        rect.height
      );

      previousPointRef.current = null;
      smoothedPointRef.current = null;
    });

    if (canvasRef.current) observer.observe(canvasRef.current);

    return () => observer.disconnect();
  }, [setupCanvas]);

  // ====================================================
  // DRAW / ERASE
  // ====================================================

  const paintSegment = useCallback((
    point: Point,
    erase = false,
    start = false
  ) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();

    const current = {
      x: point.x * rect.width,
      y: point.y * rect.height,
    };

    const previous = previousPointRef.current;

    if (!previous || start) {
      previousPointRef.current = current;
      return;
    }

    if (distance(previous, current) < 0.4) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (erase) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = Math.max(22, brushRef.current * 4);

      ctx.beginPath();
      ctx.moveTo(previous.x, previous.y);
      ctx.lineTo(current.x, current.y);
      ctx.stroke();

      ctx.restore();
      previousPointRef.current = current;
      return;
    }

    const color = colorRef.current;
    const size = brushRef.current;

    ctx.globalCompositeOperation = 'source-over';

    // Outer glow
    ctx.shadowColor = color;
    ctx.shadowBlur = size * 3;
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = color;
    ctx.lineWidth = size * 2;

    ctx.beginPath();
    ctx.moveTo(previous.x, previous.y);
    ctx.lineTo(current.x, current.y);
    ctx.stroke();

    // Main line
    ctx.shadowBlur = size * 1.2;
    ctx.globalAlpha = 0.95;
    ctx.lineWidth = size;

    ctx.beginPath();
    ctx.moveTo(previous.x, previous.y);
    ctx.lineTo(current.x, current.y);
    ctx.stroke();

    // Highlight
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, size * 0.25);

    ctx.beginPath();
    ctx.moveTo(previous.x, previous.y);
    ctx.lineTo(current.x, current.y);
    ctx.stroke();

    ctx.restore();
    previousPointRef.current = current;
  }, []);

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);

    previousPointRef.current = null;
    smoothedPointRef.current = null;
    drawingRef.current = false;
  }, []);

  const stopDrawing = useCallback(() => {
    drawingRef.current = false;
    previousPointRef.current = null;
    smoothedPointRef.current = null;
  }, []);

  // ====================================================
  // DEBUG DRAWING
  // ====================================================

  const drawDebug = useCallback((landmarks?: Landmark[]) => {
    const canvas = debugRef.current;
    const video = videoRef.current;

    if (!canvas || !video || !debugRefEnabled.current) return;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);

    if (!landmarks) return;

    const connections = [
      [0, 1], [1, 2], [2, 3], [3, 4],
      [0, 5], [5, 6], [6, 7], [7, 8],
      [5, 9], [9, 10], [10, 11], [11, 12],
      [9, 13], [13, 14], [14, 15], [15, 16],
      [13, 17], [17, 18], [18, 19], [19, 20],
      [0, 17],
    ];

    ctx.strokeStyle = '#64f5ff';
    ctx.lineWidth = 3;

    for (const [a, b] of connections) {
      ctx.beginPath();
      ctx.moveTo(landmarks[a].x * width, landmarks[a].y * height);
      ctx.lineTo(landmarks[b].x * width, landmarks[b].y * height);
      ctx.stroke();
    }

    landmarks.forEach((point, index) => {
      ctx.beginPath();
      ctx.arc(
        point.x * width,
        point.y * height,
        index === 8 ? 7 : 3,
        0,
        Math.PI * 2
      );

      ctx.fillStyle = index === 8 ? '#ff4fbe' : '#ffffff';
      ctx.fill();
    });
  }, []);

  // ====================================================
  // PROCESS HAND
  // ====================================================

  const processHand = useCallback((
    landmarks: Landmark[],
    modelGesture: string
  ) => {
    if (landmarks.length < 21) {
      stopDrawing();
      setMode('SEARCHING');
      setGestureName('Hand not clear');
      return;
    }

    const geometricMode = classifyHand(landmarks);

    // Prefer reliable geometric detection for drawing/erasing.
    // The model's classification is retained as a fallback.
    let action: HandMode = geometricMode as HandMode;

    if (action === 'IDLE') {
      if (modelGesture === 'Pointing_Up') {
        action = 'DRAW';
      } else if (modelGesture === 'Closed_Fist') {
        action = 'ERASE';
      }
    }

    const tip = landmarks[8];

    // Mirror coordinates to match the selfie preview.
    const rawPoint: Point = {
      x: THREE.MathUtils.clamp(1 - tip.x, 0, 1),
      y: THREE.MathUtils.clamp(tip.y, 0, 1),
    };

    const smoothed = smoothPoint(
      smoothedPointRef.current,
      rawPoint,
      0.48
    );

    smoothedPointRef.current = smoothed;

    if (action === 'DRAW') {
      if (!drawingRef.current || modeRef.current !== 'DRAW') {
        previousPointRef.current = null;
      }

      drawingRef.current = true;
      paintSegment(smoothed, false, !previousPointRef.current);

      modeRef.current = 'DRAW';
      setMode('DRAW');
      setGestureName('Index finger · Drawing');
      return;
    }

    if (action === 'ERASE') {
      if (!drawingRef.current || modeRef.current !== 'ERASE') {
        previousPointRef.current = null;
      }

      drawingRef.current = true;
      paintSegment(smoothed, true, !previousPointRef.current);

      modeRef.current = 'ERASE';
      setMode('ERASE');
      setGestureName('Fist / Pinch · Erasing');
      return;
    }

    // Open palm and other gestures move the pointer without drawing.
    stopDrawing();
    modeRef.current = 'IDLE';
    setMode('IDLE');

    setGestureName(
      modelGesture !== 'None'
        ? `${modelGesture} · Move`
        : 'Hand detected · Move'
    );
  }, [paintSegment, stopDrawing]);

  // ====================================================
  // TRACKING LOOP
  // ====================================================

  const trackingLoop = useCallback(() => {
    if (!cameraOnRef.current) return;

    const video = videoRef.current;
    const recognizer = recognizerRef.current;

    if (
      video &&
      recognizer &&
      video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
      video.currentTime !== lastVideoTimeRef.current
    ) {
      lastVideoTimeRef.current = video.currentTime;

      try {
        const results = recognizer.recognizeForVideo(
          video,
          performance.now()
        ) as GestureResult;

        if (results.landmarks?.[0]?.length === 21) {
          const landmarks = results.landmarks[0];

          const modelGesture =
            results.gestures?.[0]?.[0]?.categoryName ?? 'None';

          setHandDetected(true);

          processHand(landmarks, modelGesture);
          drawDebug(landmarks);
        } else {
          setHandDetected(false);
          setGestureName('No hand detected');
          stopDrawing();
          setMode('SEARCHING');
          modeRef.current = 'SEARCHING';
          drawDebug();
        }
      } catch (error) {
        console.error('Hand tracking error:', error);
        stopDrawing();
      }
    }

    rafRef.current = requestAnimationFrame(trackingLoop);
  }, [drawDebug, processHand, stopDrawing]);

  // ====================================================
  // START CAMERA
  // ====================================================

  const startCamera = useCallback(async () => {
    if (initializingRef.current || cameraOnRef.current) return;

    initializingRef.current = true;
    setLoading(true);
    setCameraError('');

    let newStream: MediaStream | null = null;
    let newRecognizer: GestureRecognizer | null = null;

    try {
      if (!window.isSecureContext) {
        throw new Error('Camera requires HTTPS or localhost.');
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera is not supported by this browser.');
      }

      // Check the local model before requesting the camera.
      const modelResponse = await fetch(MODEL_URL);

      if (!modelResponse.ok) {
        throw new Error(
          `Model not found: ${MODEL_URL}. Check public/models/gesture_recognizer.task.`
        );
      }

      newStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30, max: 30 },
        },
      });

      const video = videoRef.current;
      if (!video) throw new Error('Video element not found.');

      video.srcObject = newStream;
      video.muted = true;
      video.playsInline = true;

      await new Promise<void>((resolve, reject) => {
        let finished = false;

        const cleanup = () => {
          video.removeEventListener('loadedmetadata', onLoaded);
          video.removeEventListener('error', onError);
          window.clearTimeout(timeout);
        };

        const complete = (callback: () => void) => {
          if (finished) return;
          finished = true;
          cleanup();
          callback();
        };

        const onLoaded = () => complete(resolve);

        const onError = () => {
          complete(() => reject(new Error('Camera video failed to load.')));
        };

        const timeout = window.setTimeout(() => {
          complete(() => reject(new Error('Camera metadata timeout.')));
        }, 15000);

        video.addEventListener('loadedmetadata', onLoaded);
        video.addEventListener('error', onError);

        if (video.readyState >= HTMLMediaElement.HAVE_METADATA) {
          complete(resolve);
        }
      });

      await video.play();

      const vision = await FilesetResolver.forVisionTasks(WASM_URL);

      const options = {
        runningMode: 'VIDEO' as const,
        numHands: 1,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.5,
      };

      try {
        newRecognizer = await GestureRecognizer.createFromOptions(
          vision,
          {
            ...options,
            baseOptions: {
              modelAssetPath: MODEL_URL,
              delegate: 'GPU',
            },
          }
        );
      } catch (gpuError) {
        console.warn('GPU initialization failed. Trying CPU.', gpuError);

        newRecognizer = await GestureRecognizer.createFromOptions(
          vision,
          {
            ...options,
            baseOptions: {
              modelAssetPath: MODEL_URL,
              delegate: 'CPU',
            },
          }
        );
      }

      streamRef.current = newStream;
      recognizerRef.current = newRecognizer;

      newStream = null;
      newRecognizer = null;

      cameraOnRef.current = true;
      lastVideoTimeRef.current = -1;
      previousPointRef.current = null;
      smoothedPointRef.current = null;
      drawingRef.current = false;

      modeRef.current = 'SEARCHING';

      setCameraOn(true);
      setModelReady(true);
      setHandDetected(false);
      setMode('SEARCHING');
      setGestureName('Show your hand');

      rafRef.current = requestAnimationFrame(trackingLoop);
    } catch (error) {
      console.error('Camera initialization error:', error);

      setCameraError(getErrorMessage(error));
      cameraOnRef.current = false;

      setCameraOn(false);
      setModelReady(false);
      setHandDetected(false);
    } finally {
      newRecognizer?.close();
      newStream?.getTracks().forEach((track) => track.stop());

      if (!cameraOnRef.current && videoRef.current) {
        videoRef.current.pause();
        videoRef.current.srcObject = null;
      }

      initializingRef.current = false;
      setLoading(false);
    }
  }, [trackingLoop]);

  // ====================================================
  // STOP CAMERA
  // ====================================================

  const stopCamera = useCallback(() => {
    cameraOnRef.current = false;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

    recognizerRef.current?.close();
    recognizerRef.current = null;

    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }

    stopDrawing();

    setCameraOn(false);
    setModelReady(false);
    setHandDetected(false);
    setMode('SEARCHING');
    setGestureName('None');

    modeRef.current = 'SEARCHING';
  }, [stopDrawing]);

  // ====================================================
  // MOUSE DRAWING
  // ====================================================

  const getPointerPosition = (
    event: ReactPointerEvent<HTMLCanvasElement>
  ): Point => {
    const rect = event.currentTarget.getBoundingClientRect();

    return {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    };
  };

  const handlePointerDown = (
    event: ReactPointerEvent<HTMLCanvasElement>
  ) => {
    if (cameraOnRef.current) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    pointerDrawingRef.current = true;
    drawingRef.current = true;
    previousPointRef.current = null;

    paintSegment(getPointerPosition(event), false, true);

    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is optional.
    }
  };

  const handlePointerMove = (
    event: ReactPointerEvent<HTMLCanvasElement>
  ) => {
    if (cameraOnRef.current || !pointerDrawingRef.current) return;

    paintSegment(getPointerPosition(event));
  };

  const handlePointerUp = () => {
    pointerDrawingRef.current = false;

    if (!cameraOnRef.current) {
      drawingRef.current = false;
      previousPointRef.current = null;
    }
  };

  // ====================================================
  // FULLSCREEN
  // ====================================================

  const toggleFullscreen = async () => {
    const root = document.getElementById('living-canvas-root');
    if (!root) return;

    try {
      if (!document.fullscreenElement) {
        await root.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (error) {
      console.error('Fullscreen error:', error);
    }
  };

  useEffect(() => {
    const listener = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener('fullscreenchange', listener);
    return () => document.removeEventListener('fullscreenchange', listener);
  }, []);

  // ====================================================
  // CLEANUP
  // ====================================================

  useEffect(() => {
    return () => {
      cameraOnRef.current = false;

      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }

      streamRef.current?.getTracks().forEach((track) => track.stop());
      recognizerRef.current?.close();

      streamRef.current = null;
      recognizerRef.current = null;
    };
  }, []);

  // ====================================================
  // STATUS
  // ====================================================

  const statusText = {
    DRAW: 'DRAWING',
    ERASE: 'ERASING',
    IDLE: 'HAND DETECTED · MOVE',
    SEARCHING: cameraOn ? 'SEARCHING FOR HAND' : 'CAMERA OFF',
  }[mode];

  // ====================================================
  // UI
  // ====================================================

  return (
    <div id="living-canvas-root" className="lc-root">
      <style>{STYLES}</style>

      <div className="lc-scene">
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 0, 12], fov: 50 }}
          gl={{ antialias: true, alpha: false }}
        >
          <AmbientScene />
        </Canvas>
      </div>

      <video
        ref={videoRef}
        className={`lc-video ${debugMode && cameraOn ? 'visible' : ''}`}
        playsInline
        muted
        autoPlay
      />

      <canvas
        ref={debugRef}
        className={`lc-debug ${debugMode && cameraOn ? 'visible' : ''}`}
      />

      <canvas
        ref={canvasRef}
        className="lc-drawing"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
      />

      <header className="lc-header">
        <div className="lc-brand">
          <div className="lc-logo">
            <span />
            <span />
            <span />
          </div>

          <div>
            <div className="lc-brand-title">LIVING CANVAS</div>
            <div className="lc-brand-subtitle">A SPACE TO CREATE</div>
          </div>
        </div>

        <div className="lc-header-actions">
          <div className={`lc-status ${cameraOn ? 'active' : ''}`}>
            <span className="lc-status-dot" />
            {cameraOn ? statusText : 'MOUSE MODE'}
          </div>

          <button
            className="lc-icon-btn"
            onClick={toggleFullscreen}
            title="Toggle fullscreen"
          >
            {isFullscreen ? '↙' : '↗'}
          </button>
        </div>
      </header>

      <div className="lc-intro">
        <div className="lc-eyebrow">
          <span className="lc-eyebrow-line" />
          DIGITAL LIGHT STUDIO
        </div>

        <h1>
          Make something
          <br />
          <span>beautiful.</span>
        </h1>

        <p>Draw with your hands. Let light follow you.</p>
      </div>

      <aside className="lc-tools">
        <div className="lc-tool-label">COLOR</div>

        <div className="lc-colors">
          {COLORS.map((color) => (
            <button
              key={color.value}
              className={`lc-color ${selectedColor === color.value ? 'selected' : ''}`}
              style={{ '--swatch': color.value } as React.CSSProperties}
              title={color.name}
              aria-label={`Select ${color.name}`}
              onClick={() => setSelectedColor(color.value)}
            />
          ))}
        </div>

        <div className="lc-tool-divider" />

        <div className="lc-tool-label">BRUSH</div>

        <div className="lc-brush-options">
          {[2, 4, 7, 11].map((size) => (
            <button
              key={size}
              className={`lc-brush ${brushSize === size ? 'selected' : ''}`}
              onClick={() => setBrushSize(size)}
              title={`${size}px`}
              aria-label={`Brush size ${size}`}
            >
              <span style={{ width: size + 3, height: size + 3 }} />
            </button>
          ))}
        </div>

        <div className="lc-tool-divider" />

        <button
          className="lc-clear-btn"
          onClick={clearCanvas}
          title="Clear canvas"
          aria-label="Clear canvas"
        >
          <svg viewBox="0 0 24 24" fill="none">
            <path
              d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </aside>

      <div className="lc-camera-card">
        <div className="lc-camera-top">
          <div className="lc-camera-icon">
            <svg viewBox="0 0 24 24" fill="none">
              <rect
                x="3"
                y="6"
                width="13"
                height="12"
                rx="3"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <path
                d="m16 10 5-3v10l-5-3"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div className="lc-camera-info">
            <strong>Hand Tracking</strong>
            <span>
              {loading
                ? 'Loading camera and model...'
                : modelReady
                  ? handDetected
                    ? gestureName
                    : 'Show your hand to camera'
                  : 'Draw with your mouse or camera'}
            </span>
          </div>

          <div className={`lc-camera-indicator ${cameraOn ? 'on' : ''}`} />
        </div>

        <button
          className={`lc-camera-btn ${cameraOn ? 'running' : ''}`}
          onClick={cameraOn ? stopCamera : startCamera}
          disabled={loading}
        >
          {loading ? (
            <>
              <span className="lc-spinner" />
              INITIALIZING
            </>
          ) : cameraOn ? (
            'STOP CAMERA'
          ) : (
            'START HAND DRAWING'
          )}
        </button>

        {cameraError && <div className="lc-error">{cameraError}</div>}
      </div>

      <button
        className={`lc-debug-toggle ${debugMode ? 'on' : ''}`}
        onClick={() => setDebugMode((value) => !value)}
      >
        {debugMode ? 'HIDE TRACKING' : 'SHOW TRACKING'}
      </button>

      <footer className="lc-footer">
        <div className="lc-instructions">
          {cameraOn ? (
            <>
              <span className="lc-instruction-icon">☝</span>
              <span>
                Index finger: Draw
                <span className="lc-separator">/</span>
                Fist or pinch: Erase
                <span className="lc-separator">/</span>
                Open palm: Move
              </span>
            </>
          ) : (
            <>
              <span className="lc-instruction-icon">✦</span>
              <span>Click and drag anywhere to paint</span>
            </>
          )}
        </div>

        <div className="lc-footer-note">
          MADE TO FEEL A LITTLE MAGICAL
        </div>
      </footer>
    </div>
  );
}

// ======================================================
// STYLES
// ======================================================

const STYLES = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap');

#living-canvas-root,
#living-canvas-root * {
  box-sizing: border-box;
}

#living-canvas-root {
  --lc-bg: #070811;
  --lc-panel: rgba(14, 15, 28, 0.88);
  --lc-border: rgba(255,255,255,0.09);
  --lc-muted: #85869d;
  --lc-text: #f2f1ff;
  --lc-accent: #a78bfa;

  width: 100%;
  height: 100dvh;
  min-height: 560px;
  position: relative;
  overflow: hidden;
  isolation: isolate;
  color: var(--lc-text);
  background: var(--lc-bg);
  font-family: 'DM Sans', sans-serif;
}

#living-canvas-root button {
  font-family: inherit;
}

.lc-scene {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
}

.lc-scene canvas {
  display: block;
}

.lc-scene::after {
  content: '';
  position: absolute;
  inset: 0;
  background:
    radial-gradient(ellipse at 50% 50%, transparent 15%, rgba(7,8,17,.15) 55%, rgba(7,8,17,.8) 100%),
    linear-gradient(180deg, rgba(7,8,17,.4), transparent 35%, transparent 65%, rgba(7,8,17,.6));
  pointer-events: none;
}

.lc-video {
  position: absolute;
  right: 20px;
  top: 85px;
  z-index: 10;
  width: 220px;
  border-radius: 14px;
  opacity: 0;
  pointer-events: none;
  transform: scaleX(-1);
  transition: opacity .2s;
  border: 1px solid var(--lc-border);
}

.lc-video.visible { opacity: .8; }

.lc-debug {
  position: absolute;
  top: 85px;
  right: 20px;
  width: 220px;
  height: auto;
  z-index: 11;
  pointer-events: none;
  opacity: 0;
  transform: scaleX(-1);
}

.lc-debug.visible { opacity: 1; }

.lc-drawing {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 3;
  touch-action: none;
  cursor: crosshair;
}

.lc-header {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 84px;
  padding: 0 38px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid rgba(255,255,255,.055);
  z-index: 15;
  background: linear-gradient(180deg, rgba(7,8,17,.55), rgba(7,8,17,.04));
  backdrop-filter: blur(12px);
}

.lc-brand {
  display: flex;
  align-items: center;
  gap: 13px;
}

.lc-logo {
  display: flex;
  align-items: center;
  gap: 3px;
  height: 26px;
}

.lc-logo span {
  display: block;
  width: 4px;
  border-radius: 10px;
  background: #a78bfa;
  box-shadow: 0 0 12px rgba(167,139,250,.5);
}

.lc-logo span:nth-child(1) { height: 13px; }
.lc-logo span:nth-child(2) { height: 24px; }
.lc-logo span:nth-child(3) { height: 17px; }

.lc-brand-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 2.3px;
}

.lc-brand-subtitle {
  color: var(--lc-muted);
  font-size: 9px;
  letter-spacing: 2px;
  margin-top: 3px;
}

.lc-header-actions {
  display: flex;
  align-items: center;
  gap: 14px;
}

.lc-status {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--lc-muted);
  font-size: 9px;
  letter-spacing: 1.5px;
  padding: 9px 12px;
  border: 1px solid var(--lc-border);
  border-radius: 30px;
  background: rgba(255,255,255,.025);
  max-width: 230px;
}

.lc-status.active { color: #b4f7d4; }

.lc-status-dot,
.lc-camera-indicator {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #55566b;
  flex-shrink: 0;
}

.lc-status.active .lc-status-dot {
  background: #62e8a8;
  box-shadow: 0 0 10px rgba(98,232,168,.7);
  animation: lc-pulse 1.8s infinite;
}

.lc-icon-btn {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid var(--lc-border);
  color: var(--lc-text);
  background: rgba(255,255,255,.035);
  cursor: pointer;
  font-size: 17px;
}

.lc-intro {
  position: absolute;
  left: 10%;
  top: 24%;
  z-index: 5;
  pointer-events: none;
}

.lc-eyebrow {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 9px;
  letter-spacing: 2.6px;
  color: #a8a3c6;
  margin-bottom: 20px;
}

.lc-eyebrow-line {
  height: 1px;
  width: 22px;
  background: #9b7dff;
}

.lc-intro h1 {
  margin: 0;
  font-family: 'Space Grotesk', sans-serif;
  font-size: clamp(40px, 5.2vw, 76px);
  font-weight: 500;
  letter-spacing: -3.5px;
  line-height: 1.05;
  color: #f1efff;
}

.lc-intro h1 span {
  color: #b69aff;
  text-shadow: 0 0 30px rgba(153,110,255,.18);
}

.lc-intro p {
  font-size: 13px;
  color: #9898af;
  margin-top: 21px;
}

.lc-tools {
  position: absolute;
  left: 38px;
  top: 50%;
  transform: translateY(-50%);
  z-index: 15;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 15px 10px;
  gap: 12px;
  border: 1px solid var(--lc-border);
  border-radius: 16px;
  background: var(--lc-panel);
  backdrop-filter: blur(18px);
}

.lc-tool-label {
  color: #8889a2;
  font-size: 8px;
  letter-spacing: 1.7px;
}

.lc-colors {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.lc-color {
  appearance: none;
  border: 2px solid transparent;
  background: var(--swatch);
  width: 21px;
  height: 21px;
  border-radius: 50%;
  cursor: pointer;
  transition: transform .2s, border-color .2s;
  box-shadow: 0 0 10px color-mix(in srgb, var(--swatch), transparent 70%);
}

.lc-color:hover { transform: scale(1.18); }

.lc-color.selected {
  border-color: #fff;
  box-shadow: 0 0 0 3px rgba(167,139,250,.18), 0 0 14px var(--swatch);
}

.lc-tool-divider {
  width: 22px;
  height: 1px;
  background: rgba(255,255,255,.1);
  margin: 3px 0;
}

.lc-brush-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.lc-brush {
  width: 27px;
  height: 27px;
  border: 1px solid transparent;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  cursor: pointer;
}

.lc-brush span {
  display: block;
  background: #a9a6c0;
  border-radius: 50%;
}

.lc-brush.selected {
  border-color: rgba(167,139,250,.4);
  background: rgba(167,139,250,.12);
}

.lc-brush.selected span {
  background: #c3aaff;
  box-shadow: 0 0 8px #a78bfa;
}

.lc-clear-btn {
  width: 32px;
  height: 32px;
  border: 0;
  background: transparent;
  color: #9293ac;
  cursor: pointer;
  display: grid;
  place-items: center;
  position: relative;
  z-index: 20;
  pointer-events: auto;
}

.lc-clear-btn svg {
  width: 19px;
  height: 19px;
}

.lc-clear-btn:hover { color: #ff7c9a; }

.lc-camera-card {
  position: absolute;
  bottom: 96px;
  right: 38px;
  width: 260px;
  z-index: 15;
  padding: 16px;
  border: 1px solid var(--lc-border);
  border-radius: 16px;
  background: rgba(12,13,25,.83);
  backdrop-filter: blur(18px);
}

.lc-camera-top {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 13px;
}

.lc-camera-icon {
  width: 33px;
  height: 33px;
  border: 1px solid rgba(167,139,250,.25);
  border-radius: 9px;
  color: #b59aff;
  background: rgba(167,139,250,.09);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.lc-camera-icon svg {
  width: 17px;
  height: 17px;
}

.lc-camera-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.lc-camera-info strong {
  font-size: 11px;
  font-weight: 600;
}

.lc-camera-info span {
  font-size: 9px;
  color: var(--lc-muted);
  overflow-wrap: anywhere;
}

.lc-camera-indicator.on {
  background: #62e8a8;
  box-shadow: 0 0 8px rgba(98,232,168,.6);
}

.lc-camera-btn {
  width: 100%;
  height: 37px;
  border: 1px solid rgba(167,139,250,.3);
  border-radius: 9px;
  background: rgba(167,139,250,.13);
  color: #cbb6ff;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 1.5px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.lc-camera-btn.running {
  background: rgba(255,100,125,.07);
  border-color: rgba(255,100,125,.2);
  color: #ff8fa5;
}

.lc-camera-btn:disabled {
  opacity: .6;
  cursor: wait;
}

.lc-spinner {
  width: 12px;
  height: 12px;
  border: 2px solid rgba(203,182,255,.2);
  border-top-color: #cbb6ff;
  border-radius: 50%;
  animation: lc-spin .7s linear infinite;
}

.lc-error {
  font-size: 10px;
  color: #ff8fa5;
  line-height: 1.5;
  margin-top: 10px;
  overflow-wrap: anywhere;
}

.lc-debug-toggle {
  position: absolute;
  top: 105px;
  right: 38px;
  z-index: 15;
  padding: 9px 12px;
  background: rgba(255,255,255,.035);
  border: 1px solid var(--lc-border);
  border-radius: 8px;
  color: #9292a9;
  font-size: 8px;
  letter-spacing: 1.3px;
  cursor: pointer;
}

.lc-debug-toggle.on {
  border-color: rgba(167,139,250,.4);
  color: #c4afff;
  background: rgba(167,139,250,.1);
}

.lc-footer {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 15;
  min-height: 62px;
  padding: 10px 38px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-top: 1px solid rgba(255,255,255,.055);
  background: rgba(7,8,17,.5);
  backdrop-filter: blur(12px);
}

.lc-instructions {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #9696ad;
  font-size: 10px;
}

.lc-instruction-icon {
  color: #b79bff;
  font-size: 15px;
}

.lc-separator {
  margin: 0 9px;
  color: #55556c;
}

.lc-footer-note {
  color: #58596f;
  font-size: 8px;
  letter-spacing: 2px;
}

@keyframes lc-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: .5; }
}

@keyframes lc-spin {
  to { transform: rotate(360deg); }
}

@media (max-width: 900px) {
  .lc-intro { left: 12%; top: 21%; }
  .lc-intro h1 { font-size: clamp(44px, 8vw, 68px); }
  .lc-tools { left: 18px; }
  .lc-camera-card { right: 20px; bottom: 85px; }
  .lc-header { padding: 0 22px; }
  .lc-footer { padding: 10px 22px; }
  .lc-footer-note { display: none; }
}

@media (max-width: 600px) {
  #living-canvas-root { min-height: 520px; }
  .lc-header { height: 65px; padding: 0 16px; }
  .lc-brand-title { font-size: 10px; letter-spacing: 1.6px; }
  .lc-brand-subtitle { font-size: 8px; letter-spacing: 1.5px; }
  .lc-status { max-width: 140px; font-size: 8px; letter-spacing: .7px; padding: 7px 9px; }
  .lc-icon-btn { width: 30px; height: 30px; }
  .lc-intro { top: 17%; left: 24px; }
  .lc-intro h1 { font-size: 47px; letter-spacing: -2.6px; }
  .lc-intro p { font-size: 11px; margin-top: 13px; }
  .lc-eyebrow { font-size: 8px; letter-spacing: 1.7px; margin-bottom: 14px; }
  .lc-tools { top: auto; bottom: 105px; left: 15px; transform: none; padding: 10px 8px; gap: 8px; border-radius: 13px; }
  .lc-colors { gap: 7px; }
  .lc-color { width: 18px; height: 18px; }
  .lc-brush { width: 24px; height: 24px; }
  .lc-camera-card { width: min(220px, calc(100% - 85px)); right: 12px; bottom: 100px; padding: 12px; }
  .lc-camera-info strong { font-size: 10px; }
  .lc-camera-info span { font-size: 8px; }
  .lc-camera-btn { height: 35px; font-size: 8px; letter-spacing: 1px; }
  .lc-debug-toggle { top: 77px; right: 13px; padding: 8px 10px; font-size: 8px; }
  .lc-video, .lc-debug { top: 110px; right: 12px; width: min(180px, 45vw); }
  .lc-footer { min-height: 55px; padding: 8px 12px; justify-content: center; }
  .lc-instructions { font-size: 9px; gap: 6px; flex-wrap: wrap; justify-content: center; text-align: center; }
  .lc-separator { margin: 0 4px; }
}

@media (max-width: 380px) {
  .lc-intro h1 { font-size: 40px; }
  .lc-camera-card { width: calc(100% - 82px); }
  .lc-status { max-width: 115px; }
}

@media (prefers-reduced-motion: reduce) {
  #living-canvas-root *,
  #living-canvas-root *::before,
  #living-canvas-root *::after {
    animation-duration: .01ms !important;
    transition-duration: .01ms !important;
  }
}
`;
