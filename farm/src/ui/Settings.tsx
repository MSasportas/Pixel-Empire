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
  // 'copy' shows the farm code to copy by hand; 'paste' shows a box to paste one into.
  const [codeBox, setCodeBox] = useState<null | { mode: 'copy' | 'paste'; text: string }>(null);
  if (!ui.settingsOpen) return null;

  const fileName = () => `farm-${new Date().toISOString().slice(0, 10)}.json`;
  const doExport = async () => {
    const text = exportSave(c.store.envelope());
    // iPhone home-screen apps can't download files, so use the Share sheet there (Save to Files, Notes, AirDrop).
    const shareFile = typeof File !== 'undefined' ? new File([text], fileName(), { type: 'application/json' }) : null;
    if (shareFile && navigator.canShare?.({ files: [shareFile] })) {
      try {
        await navigator.share({ files: [shareFile], title: 'My Sunny Acres farm' });
        setMsg('Farm file shared. Keep it somewhere safe.');
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        // Sharing failed: fall back to a normal download.
      }
    }
    const blob = new Blob([text], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName();
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMsg('Farm saved to a file.');
  };
  const doCopyCode = async () => {
    const text = exportSave(c.store.envelope(), true);
    try {
      await navigator.clipboard.writeText(text);
      setCodeBox(null);
      setMsg('Farm code copied. Paste it into Notes (or a message to yourself) to keep it safe.');
    } catch {
      // Clipboard blocked: show the code so it can be selected and copied by hand.
      setCodeBox({ mode: 'copy', text });
      setMsg(null);
    }
  };
  const loadText = (text: string) => {
    const r = parseImport(text);
    if (!r.ok) return setMsg(r.error);
    setCodeBox(null);
    setConfirm({
      text: `Replace this farm with "${r.envelope.state.name}" (level ${r.envelope.state.level})? Your current farm is kept as a backup.`,
      run: async () => {
        await c.store.replaceFarm(r.envelope.state);
        setMsg('Farm loaded.');
      },
    });
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    loadText(await f.text());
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
            <h3>Back up your farm</h3>
            <p className="small">
              Your farm is saved on this device only. If you delete the game&apos;s Home Screen icon, its farm is deleted too,
              so copy your farm code first and paste it back in after.
            </p>
            <div className="row">
              <button className="btn" onClick={() => void doCopyCode()}>Copy farm code</button>
              <button className="btn" disabled={readOnly} onClick={() => { setMsg(null); setCodeBox({ mode: 'paste', text: '' }); }}>Paste farm code</button>
            </div>
            {codeBox && (
              <div className="code-box">
                <textarea
                  aria-label={codeBox.mode === 'copy' ? 'Your farm code' : 'Paste your farm code here'}
                  placeholder="Paste your farm code here"
                  value={codeBox.text}
                  readOnly={codeBox.mode === 'copy'}
                  rows={4}
                  onFocus={(e) => codeBox.mode === 'copy' && e.currentTarget.select()}
                  onChange={(e) => setCodeBox({ mode: 'paste', text: e.target.value })}
                />
                {codeBox.mode === 'copy' && <p className="small">Select all of this code and copy it.</p>}
                <div className="row">
                  <button className="btn" onClick={() => setCodeBox(null)}>{codeBox.mode === 'copy' ? 'Done' : 'Cancel'}</button>
                  {codeBox.mode === 'paste' && (
                    <button className="btn" disabled={!codeBox.text.trim()} onClick={() => loadText(codeBox.text)}>Load this farm</button>
                  )}
                </div>
              </div>
            )}
            <div className="row">
              <button className="btn" onClick={() => void doExport()}>Save farm to a file</button>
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
