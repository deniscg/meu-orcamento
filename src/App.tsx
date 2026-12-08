import React, { useEffect, useRef, useState } from 'react';
import { useStore } from './store';
import { autoSync } from './sync';
import { addMonths, curYM } from './util';
import type { Tx } from './types';
import { Dashboard } from './views/Dashboard';
import { PhotoFlow } from './views/PhotoFlow';
import { ManualEntry } from './views/ManualEntry';
import { CategoryDetail } from './views/CategoryDetail';
import { RemainingView } from './views/RemainingView';
import { Checkpoint, shouldShowCheckpoint } from './views/Checkpoint';
import { MindMap } from './views/MindMap';
import { Reports } from './views/Reports';
import { SettingsView } from './views/SettingsView';

type View = 'dash' | 'mapa' | 'relatorios' | 'ajustes';

export default function App() {
  const store = useStore();
  const data = store.data;
  const [view, setView] = useState<View>('dash');
  const [ym, setYm] = useState(curYM());
  const [photo, setPhoto] = useState<{ file: File; dataUrl: string } | null>(null);
  const [manual, setManual] = useState<string | undefined>(undefined); // categoria pré-selecionada
  const [catOpen, setCatOpen] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(false);
  const [toast, setToast] = useState('');
  const [checkpoint, setCheckpoint] = useState<{ ym: string; fk: 1 | 2 } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = data.settings.theme;
    const id = setTimeout(() => {
      const c = shouldShowCheckpoint(data);
      if (c) setCheckpoint(c);
    }, 800);
    return () => clearTimeout(id);
  }, [data]);

  useEffect(() => { autoSync(); }, []);

  const showToast = (t: string) => { setToast(t); setTimeout(() => setToast(''), 2500); };

  const onPhotoFile = (f: File | null) => {
    if (!f) return;
    const r = new FileReader();
    r.onload = () => setPhoto({ file: f, dataUrl: String(r.result) });
    r.readAsDataURL(f);
  };

  const onConfirmed = (tx: Tx) => {
    if (photo) setPhoto(null);
    if (manual !== undefined) setManual(undefined);
    showToast(`✅ Lançado: R$ ${(tx.amountCents / 100).toFixed(2).replace('.', ',')}`);
    setYm(curYM());
  };

  return (
    <div className="app">
      {view === 'dash' && (
        <Dashboard
          data={data} ymStr={ym}
          onPrevMonth={() => setYm(addMonths(ym, -1))}
          onNextMonth={() => setYm(addMonths(ym, 1))}
          onOpenCat={(id) => setCatOpen(id)}
          onOpenRemaining={() => setRemaining(true)}
        />
      )}
      {view === 'mapa' && <MindMap data={data} ymStr={ym} />}
      {view === 'relatorios' && (
        <Reports data={data} ymStr={ym} onPrev={() => setYm(addMonths(ym, -1))} onNext={() => setYm(addMonths(ym, 1))} />
      )}
      {view === 'ajustes' && <SettingsView data={data} ymStr={ym} />}

      {/* Barra inferior: botão gigante de foto + manual */}
      {view === 'dash' && (
        <div className="fab-bar">
          <button className="fab-side" onClick={() => setManual('mercado')}><span><b>✏️</b> Manual</span></button>
          <button className="fab" onClick={() => fileRef.current?.click()} aria-label="Lançar gasto por foto do cupom">
            <span>📷</span>Lançar gasto
          </button>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={(e) => onPhotoFile(e.target.files?.[0] ?? null)} />
        </div>
      )}

      {/* Navegação */}
      <nav className="tabbar">
        <button className={view === 'dash' ? 'on' : ''} onClick={() => setView('dash')}><span className="ic">🏠</span>Início</button>
        <button className={view === 'mapa' ? 'on' : ''} onClick={() => setView('mapa')}><span className="ic">🗺️</span>Mapa</button>
        <button className={view === 'dash' ? 'camera-slot' : 'camera-slot'} onClick={() => fileRef.current?.click()}><span className="ic">📷</span>Lançar</button>
        <button className={view === 'relatorios' ? 'on' : ''} onClick={() => setView('relatorios')}><span className="ic">📊</span>Relatórios</button>
        <button className={view === 'ajustes' ? 'on' : ''} onClick={() => setView('ajustes')}><span className="ic">⚙️</span>Ajustes</button>
      </nav>

      {photo && (
        <PhotoFlow file={photo.file} dataUrl={photo.dataUrl} data={data}
          onClose={() => setPhoto(null)} onConfirmed={onConfirmed} />
      )}
      {manual !== undefined && !photo && (
        <ManualEntry data={data} presetCategory={manual} onClose={() => setManual(undefined)} onConfirmed={onConfirmed} />
      )}
      {catOpen && (
        <CategoryDetail data={data} ymStr={ym} catId={catOpen} onClose={() => setCatOpen(null)} onAdd={(id) => { setCatOpen(null); setManual(id); }} />
      )}
      {remaining && <RemainingView data={data} ymStr={ym} onClose={() => setRemaining(false)} />}
      {checkpoint && <Checkpoint data={data} ymStr={checkpoint.ym} fk={checkpoint.fk} onClose={() => setCheckpoint(null)} />}

      {toast && (
        <div style={{ position: 'fixed', top: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 80 }}>
          <div className="banner info" style={{ boxShadow: '0 4px 16px rgba(0,0,0,.25)' }}>{toast}</div>
        </div>
      )}
    </div>
  );
}
