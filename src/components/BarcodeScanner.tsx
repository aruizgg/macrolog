import React, { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, CameraOff, Loader2, Search } from 'lucide-react';

interface BarcodeScannerProps {
  onDetected: (barcode: string) => void;
}

const SUPPORTED_FORMATS = [
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_128,
];

export const BarcodeScanner: React.FC<BarcodeScannerProps> = ({ onDetected }) => {
  const uniqueId = useId().replace(/:/g, '');
  const containerId = `macrolog-qr-${uniqueId}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const detectedOnceRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');

  const stopCamera = async () => {
    const inst = scannerRef.current;
    scannerRef.current = null;
    if (inst) {
      try {
        if (inst.isScanning) {
          await inst.stop();
        }
        await inst.clear();
      } catch {
        // ignore cleanup errors
      }
    }
    setCameraActive(false);
    setStarting(false);
  };

  const startCamera = async () => {
    setError(null);
    setStarting(true);
    detectedOnceRef.current = false;

    try {
      const scanner = new Html5Qrcode(containerId, {
        formatsToSupport: SUPPORTED_FORMATS,
        verbose: false,
      });
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 240, height: 110 },
          aspectRatio: 1.5,
        },
        (decodedText) => {
          if (detectedOnceRef.current) return;
          detectedOnceRef.current = true;
          void stopCamera().then(() => onDetected(decodedText));
        },
        () => {
          // frame without barcode — ignore
        }
      );
      setCameraActive(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo acceder a la cámara. Comprueba los permisos del navegador (requiere HTTPS).';
      setError(msg);
      await stopCamera();
    } finally {
      setStarting(false);
    }
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = manualCode.trim();
    if (clean) {
      onDetected(clean);
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl bg-slate-950 ring-1 ring-slate-800">
        <div
          id={containerId}
          className={`w-full ${cameraActive ? 'min-h-[220px]' : 'h-0 overflow-hidden'}`}
        />

        {!cameraActive && (
          <div className="flex flex-col items-center justify-center gap-3 px-4 py-7 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
              {starting ? <Loader2 className="h-6 w-6 animate-spin" /> : <Camera className="h-6 w-6" />}
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Escanear código de barras</p>
              <p className="mt-0.5 text-xs text-slate-400">
                Usa la cámara trasera para leer EAN-13 / UPC y consultar Open Food Facts.
              </p>
            </div>
            <button
              type="button"
              disabled={starting}
              onClick={() => void startCamera()}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 active:scale-95 transition disabled:opacity-60"
            >
              <Camera className="h-4 w-4" />
              {starting ? 'Abriendo cámara...' : 'Activar cámara'}
            </button>
          </div>
        )}

        {cameraActive && (
          <button
            type="button"
            onClick={() => void stopCamera()}
            className="absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-slate-950/80 px-3 py-1.5 text-xs font-medium text-white ring-1 ring-white/20 backdrop-blur"
          >
            <CameraOff className="h-3.5 w-3.5" />
            Cerrar
          </button>
        )}
      </div>

      {error && (
        <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-300 ring-1 ring-rose-500/20">
          {error}
        </p>
      )}

      <form onSubmit={handleManualSubmit} className="flex gap-2">
        <input
          type="text"
          inputMode="numeric"
          placeholder="O escribe el código de barras (ej. 8480000...)"
          value={manualCode}
          onChange={(e) => setManualCode(e.target.value)}
          className="flex-1 rounded-xl bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 ring-1 ring-slate-800 focus:outline-none focus:ring-emerald-500"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center rounded-xl bg-slate-800 px-3.5 text-slate-200 ring-1 ring-slate-700 active:scale-95"
          aria-label="Buscar código"
        >
          <Search className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
