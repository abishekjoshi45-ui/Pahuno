import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import jsQR from 'jsqr';
import { Camera, ImageUp, Keyboard, QrCode, RefreshCw, X } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { parseScannedQrPayload } from '../lib/qr.ts';

interface QrScannerViewProps {
  onClose?: () => void;
  embedded?: boolean;
}

export const QrScannerView: React.FC<QrScannerViewProps> = ({ onClose, embedded = false }) => {
  const navigate = useNavigate();
  const { toast } = useApp();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);

  const [cameraState, setCameraState] = useState<'starting' | 'active' | 'denied' | 'unsupported'>('starting');
  const [statusMessage, setStatusMessage] = useState('Point your camera at any PAHUNO Room QR card.');
  const [manualInput, setManualInput] = useState('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const handleDecodedText = useCallback(
    (raw: string) => {
      const parsed = parseScannedQrPayload(raw);
      if (!parsed) {
        setStatusMessage('QR detected, but it is not a recognized PAHUNO Room or Hotel QR code.');
        return false;
      }
      stopCamera();
      toast(`QR verified — opening ${parsed.label}`, 'success');
      onClose?.();
      navigate(parsed.internalPath);
      return true;
    },
    [navigate, onClose, stopCamera, toast],
  );

  const startCamera = useCallback(async () => {
    stopCamera();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraState('unsupported');
      setStatusMessage('Live camera is unavailable in this browser. Upload a QR image or paste a room link below.');
      return;
    }

    setCameraState('starting');
    setStatusMessage('Starting camera...');

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch {
        // Fallback to any available camera (e.g., laptop webcam)
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stopCamera();
        return;
      }
      video.srcObject = stream;
      video.setAttribute('playsinline', 'true');
      await video.play();
      setCameraState('active');
      setStatusMessage('Align the Room QR code inside the frame.');

      const scanFrame = () => {
        const v = videoRef.current;
        const c = canvasRef.current;
        if (!v || !c || !streamRef.current) return;

        if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0 && v.videoHeight > 0) {
          c.width = v.videoWidth;
          c.height = v.videoHeight;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(v, 0, 0, c.width, c.height);
            const imgData = ctx.getImageData(0, 0, c.width, c.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height, {
              inversionAttempts: 'attemptBoth',
            });
            if (code?.data) {
              const navigated = handleDecodedText(code.data);
              if (navigated) return;
            }
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };

      rafRef.current = requestAnimationFrame(scanFrame);
    } catch {
      setCameraState('denied');
      setStatusMessage('Camera permission was blocked or unavailable. You can upload a QR image or paste the room link below.');
    }
  }, [facingMode, handleDecodedText, stopCamera]);

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, [startCamera, stopCamera]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, c.width, c.height);
        const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (decoded?.data) {
          handleDecodedText(decoded.data);
        } else {
          toast('No readable QR code found in that image. Try a clearer crop.', 'error');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    const ok = handleDecodedText(manualInput);
    if (!ok) {
      toast('Enter a valid PAHUNO Room QR URL (e.g., /guest/himalayan-courtyard-demo/demo-room-101)', 'error');
    }
  };

  return (
    <div className={embedded ? 'space-y-5' : 'space-y-4'}>
      {!embedded && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-serif text-xl font-semibold text-[#171717] dark:text-[#FAF7F0]">
            <QrCode className="w-5 h-5 text-[#123D32] dark:text-[#D4B477]" />
            Scan PAHUNO Room QR
          </div>
          {onClose && (
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
              aria-label="Close QR scanner"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      )}

      {/* Live Camera Viewfinder */}
      <div className="relative rounded-xl overflow-hidden bg-[#111312] aspect-[4/3] flex items-center justify-center border border-[#E7E3DB] dark:border-neutral-800">
        <video
          ref={videoRef}
          muted
          playsInline
          className={`w-full h-full object-cover ${cameraState === 'active' ? 'block' : 'hidden'}`}
        />
        <canvas ref={canvasRef} className="hidden" />

        {cameraState === 'active' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-52 h-52 sm:w-60 sm:h-60 rounded-2xl border-2 border-[#D4B477] shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
          </div>
        )}

        {cameraState !== 'active' && (
          <div className="p-6 text-center text-[#FAF7F0] space-y-3 max-w-sm">
            <Camera className="w-10 h-10 mx-auto text-[#D4B477]" />
            <p className="text-xs text-white/80 leading-relaxed">{statusMessage}</p>
            <button
              type="button"
              onClick={startCamera}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D4B477] text-[#171717] text-xs font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry Camera
            </button>
          </div>
        )}

        {cameraState === 'active' && (
          <button
            type="button"
            onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
            className="absolute bottom-3 right-3 px-3 py-1.5 rounded-lg bg-black/65 text-[#FAF7F0] text-xs font-medium hover:bg-black/80"
          >
            Flip Camera
          </button>
        )}
      </div>

      <p className="text-xs text-neutral-600 dark:text-neutral-400 text-center">{statusMessage}</p>

      {/* Secondary Methods: Upload QR Image + Paste Link */}
      <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-[#E7E3DB] dark:border-neutral-800">
        <label className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#123D32] dark:border-[#D4B477] text-[#123D32] dark:text-[#D4B477] text-xs font-semibold cursor-pointer hover:bg-[#123D32]/5">
          <ImageUp className="w-4 h-4" />
          Upload QR Image (PNG / JPG)
          <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
        </label>

        <button
          type="button"
          onClick={() => handleDecodedText('demo-room-101')}
          className="px-4 py-2.5 rounded-lg bg-[#FAF7F0] dark:bg-neutral-900 border border-[#E7E3DB] dark:border-neutral-700 text-xs font-semibold hover:border-[#123D32]"
        >
          Open Demo Room 101 Directly
        </button>
      </div>

      <form onSubmit={handleManualSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Keyboard className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="Or paste Room QR link (e.g., /guest/.../rm-...)"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-xs"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold shrink-0"
        >
          Open
        </button>
      </form>
    </div>
  );
};

export const QrScannerModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-lg w-full rounded-2xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <QrScannerView onClose={onClose} />
      </div>
    </div>
  );
};
