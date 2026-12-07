import { useRef, useState } from 'react';
import { createStarterFarm } from '../application/farms';
import { exportSave, parseImport } from '../persistence/transfer';
import { CloseIcon } from './icons';
import { useController, useFarm, useUi } from './hooks';

/** Settings: backup export/import and starting over. Every destructive step asks first. */
export function Settings() {
  const c = useController();
  const ui = useUi();
  const { readOnly } = useFarm();
  const file = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState<null | { text: string; run: () => Promise<void> }>(null);
  const [msg, setMsg] = useState<string | null>(null);
  if (!ui.settingsOpen) return null;

  const doExport = () => {
    const blob = new Blob([exportSave(c.store.envelope())], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `farm-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMsg('Farm saved to a file.');
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const r = parseImport(await f.text());
    if (!r.ok) return setMsg(r.error);
    setConfirm({
      text: `Replace this farm with "${r.envelope.state.name}" (level ${r.envelope.state.level})? Your current farm is kept as a backup.`,
      run: async () => {
        await c.store.replaceFarm(r.envelope.state);
        setMsg('Farm loaded.');
      },
    });
  };
  const doReset = () =>
    setConfirm({
      text: 'Start a brand new farm? Your current farm is kept as a backup until your next change.',
      run: async () => {
        await c.store.replaceFarm(createStarterFarm(c.store.state.farmId, c.store.clock.now(), c.store.catalog));
        setMsg('New farm started.');
      },
    });
  const set = (patch: Partial<typeof c.store.state.settings>) => void c.store.dispatch({ type: 'SETTINGS', patch });

  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && c.closeModals()}>
      <div className="modal settings" role="dialog" aria-modal="true" aria-label="Settings">
        <div className="modal-head">
          <h2>Settings</h2>
          <button className="close" onClick={() => c.closeModals()} aria-label="Close settings"><CloseIcon /></button>
        </div>
        {confirm ? (
          <div className="confirm">
            <p>{confirm.text}</p>
            <div className="row">
              <button className="btn" onClick={() => setConfirm(null)}>Cancel</button>
              <button className="btn danger" onClick={() => void confirm.run().then(() => setConfirm(null), (e) => setMsg(String(e)))}>Yes, do it</button>
            </div>
          </div>
        ) : (
          <div className="settings-body">
            <label className="slider">
              Sound effects
              <input
                type="range" min={0} max={1} step={0.1} value={c.store.state.settings.sfxVolume} disabled={readOnly}
                aria-label="Sound effects volume"
                onChange={(e) => set({ sfxVolume: Number(e.target.value) })}
              />
              <span>{c.store.state.settings.sfxVolume === 0 ? 'Off' : `${Math.round(c.store.state.settings.sfxVolume * 100)}%`}</span>
            </label>
            <label className="check">
              <input type="checkbox" checked={c.store.state.settings.reducedMotion} disabled={readOnly} onChange={(e) => set({ reducedMotion: e.target.checked })} />
              Reduce motion
            </label>
            <h3>Your farm file</h3>
            <p className="small">Farms are saved in this browser only. Save a file to keep a backup or move your farm to another browser.</p>
            <div className="row">
              <button className="btn" onClick={doExport}>Save farm to a file</button>
              <button className="btn" disabled={readOnly} onClick={() => file.current?.click()}>Load farm from a file</button>
              <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
            </div>
            <h3>Start over</h3>
            <div className="row">
              <button className="btn danger" disabled={readOnly} onClick={doReset}>Start a new farm</button>
            </div>
            {msg && <p className="msg" role="status">{msg}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
