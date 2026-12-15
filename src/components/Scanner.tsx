import { useEffect, useRef, useState } from 'react';

function beep() {
  try { const C = (window as any).AudioContext || (window as any).webkitAudioContext; const a = new C(); const o = a.createOscillator(); const g = a.createGain(); o.frequency.value = 1100; g.gain.value = 0.15; o.connect(g); g.connect(a.destination); o.start(); setTimeout(() => { o.stop(); a.close(); }, 120); } catch { /* sin sonido */ }
}

/** Lee códigos de barras con la cámara del celular o la tablet. */
export function CameraScanner({ onCode, onClose, continuous = false }: { onCode: (code: string) => string | void; onClose: () => void; continuous?: boolean }) {
  const vref = useRef<HTMLVideoElement>(null);
  const cb = useRef(onCode); cb.current = onCode;
  const close = useRef(onClose); close.current = onClose;
  const [msg, setMsg] = useState('Abriendo la cámara…');

  useEffect(() => {
    let stream: MediaStream | null = null; let timer: any; let reader: any; let stopped = false; let last = ''; let lt = 0;
    const stop = () => { stopped = true; clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); try { reader?.reset(); } catch { /* nada */ } };
    const hit = (code: string) => {
      const now = Date.now(); if (code === last && now - lt < 1800) return; last = code; lt = now;
      const r = cb.current(String(code).trim()); beep(); if (r) setMsg(r);
      if (!continuous) { stop(); close.current(); }
    };
    (async () => {
      const v = vref.current; if (!v) return;
      if (!navigator.mediaDevices?.getUserMedia) { setMsg('Este navegador no permite usar la cámara.'); return; }
      try {
        if ('BarcodeDetector' in window) {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
          v.srcObject = stream; await v.play(); setMsg('Apunta la cámara al código de barras');
          const det = new (window as any).BarcodeDetector({ formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'qr_code'] });
          timer = setInterval(async () => { if (v.readyState < 2 || stopped) return; try { const r = await det.detect(v); if (r.length) hit(r[0].rawValue); } catch { /* sigue */ } }, 250);
        } else {
          const { BrowserMultiFormatReader } = await import('@zxing/library');
          reader = new BrowserMultiFormatReader(); setMsg('Apunta la cámara al código de barras');
          await reader.decodeFromVideoDevice(null, v, (res: any) => { if (res) hit(res.getText()); });
        }
      } catch { setMsg('No se pudo abrir la cámara. Permite el acceso a la cámara en el navegador.'); }
    })();
    return stop;
  }, [continuous]);

  return (
    <div className="cam"><div className="cam-box">
      <div className="cam-h"><b>📷 Escanear con la cámara</b><button className="btn alt" onClick={() => close.current()}>✖️ Cerrar</button></div>
      <video ref={vref} id="camVideo" playsInline muted autoPlay />
      <div className="cam-m">{msg}</div>
    </div></div>
  );
}
