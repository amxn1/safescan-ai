import { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, RefreshCw } from 'lucide-react';

interface BarcodeScannerProps {
  onDetected: (barcode: string) => void;
}

export function BarcodeScanner({ onDetected }: BarcodeScannerProps) {
  const elementId = useId().replace(/:/g, '');
  const containerId = `safescan-qr-${elementId}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stopScanner = async () => {
    try {
      if (scannerRef.current && scannerRef.current.isScanning) {
        await scannerRef.current.stop();
      }
      scannerRef.current?.clear();
    } catch {
      // ignore stop cleanup error
    }
    setScanning(false);
  };

  const startScanner = async () => {
    setError(null);
    try {
      const html5Qr = new Html5Qrcode(containerId);
      scannerRef.current = html5Qr;
      setScanning(true);

      await html5Qr.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 260, height: 140 },
        },
        (decodedText) => {
          onDetectedRef.current(decodedText.trim());
          stopScanner();
        },
        () => {
          // frame decode miss is expected while aiming
        }
      );
    } catch (err) {
      setScanning(false);
      setError(
        err instanceof Error
          ? `Camera access unavailable (${err.message}). Enter a barcode manually below or upload a label photo.`
          : 'Camera unavailable. Enter barcode manually below.'
      );
    }
  };

  useEffect(() => {
    return () => {
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-900/95 overflow-hidden relative min-h-[220px] flex items-center justify-center">
        <div id={containerId} className="w-full" />
        {!scanning && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-slate-900/90 text-white">
            <Camera className="h-10 w-10 text-teal-400 mb-2" />
            <p className="text-sm font-medium">Camera Barcode Scanner (EAN / UPC / Retail)</p>
            <p className="text-xs text-slate-300 mt-1 max-w-xs">
              Grant camera permission to scan retail product barcodes directly in your browser.
            </p>
            <button
              type="button"
              onClick={startScanner}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-xs font-semibold transition-colors"
            >
              <Camera className="h-4 w-4" />
              Start Camera Scan
            </button>
          </div>
        )}
      </div>

      {scanning && (
        <button
          type="button"
          onClick={stopScanner}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-medium hover:bg-rose-100"
        >
          <CameraOff className="h-3.5 w-3.5" />
          Stop Camera
        </button>
      )}

      {error && (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <span>{error}</span>
          <button
            type="button"
            onClick={startScanner}
            className="inline-flex items-center gap-1 font-semibold underline shrink-0"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
