import type { ReactElement } from 'react';
import { BarnIcon, BoxIcon, CloseIcon, FitIcon, HandIcon, MarketIcon, MinusIcon, MoveIcon, NeedleIcon, PlusIcon, SellIcon, TurnIcon, UndoIcon } from './icons';
import { formatDuration, useController, useFarm, useNow, useUi } from './hooks';

function ToolButton(props: { label: string; active?: boolean; disabled?: boolean; note?: string; onClick?: () => void; children: ReactElement; keyHint?: string }) {
  return (
    <button
      className={`tool${props.active ? ' active' : ''}`}
      aria-pressed={props.active}
      aria-disabled={props.disabled}
      disabled={props.disabled}
      onClick={props.onClick}
      title={props.note ?? `${props.label}${props.keyHint ? ` (${props.keyHint})` : ''}`}
    >
      {props.children}
      <span>{props.label}</span>
    </button>
  );
}

export function Toolbar() {
  const c = useController();
  const ui = useUi();
  useFarm();
  const now = useNow(c.store.clock.now);
  if (ui.edit) return <EditBar />;
  const rest = c.raid.restLeft(now);
  return (
    <nav className="toolbar" aria-label="Farm tools">
      <ToolButton label="Hand" keyHint="1" active={ui.tool === 'multi' && !ui.placing} onClick={() => c.cancel()}><HandIcon /></ToolButton>
      <ToolButton label="Edit farm" keyHint="E" onClick={() => c.editStart()}><MoveIcon /></ToolButton>
      <ToolButton label="Barn" keyHint="A" active={ui.window?.kind === 'barn'} onClick={() => c.openBarn()}><BarnIcon /></ToolButton>
      <ToolButton label="Storage" keyHint="B" active={ui.storageOpen} onClick={() => c.openStorage()}><BoxIcon /></ToolButton>
      <ToolButton label="Market" keyHint="M" active={!!ui.market} onClick={() => c.openMarket('fields')}><MarketIcon /></ToolButton>
      <ToolButton label={rest > 0 ? formatDuration(rest) : 'Raid'} note={rest > 0 ? 'Your animals are resting after the last raid' : 'Raid a computer farm'} onClick={() => c.raid.open()}><NeedleIcon size={30} /></ToolButton>
    </nav>
  );
}

/** Edit farm: drag things around, then Save (or Cancel to put everything back). */
function EditBar() {
  const c = useController();
  const ui = useUi();
  useFarm();
  const ed = ui.edit!;
  const problems = c.editProblems().size;
  const changes = c.editChanges();
  const sel = ed.selected ? c.confirmTargetFor(ed.selected) : null;
  return (
    <nav className="toolbar edit-bar" aria-label="Edit farm">
      <div className="edit-hint" role="status">
        {problems ? <b className="bad">{problems} {problems === 1 ? 'thing is' : 'things are'} in the way (red)</b>
          : changes ? <b>{changes} moved. Press Save when you like it.</b>
          : <b>Drag anything to move it.</b>}
      </div>
      <ToolButton label="Undo" disabled={!ed.undo.length} onClick={() => c.editUndo()}><UndoIcon size={30} /></ToolButton>
      <ToolButton label="Turn" keyHint="R" disabled={!c.editCanTurn()} onClick={() => c.editTurn()}><TurnIcon size={30} /></ToolButton>
      <ToolButton label="Sell" disabled={!sel || sel.fixed} note={sel?.fixed ? 'This stays on your farm' : 'Sell or store the picked item'} onClick={() => ed.selected && c.askSell(ed.selected)}><SellIcon /></ToolButton>
      <ToolButton label="Cancel" keyHint="Esc" onClick={() => c.editCancel()}><CloseIcon size={26} /></ToolButton>
      <button className="btn go edit-save" disabled={problems > 0} onClick={() => void c.editSave()}>Save</button>
    </nav>
  );
}

export function ZoomControls() {
  const c = useController();
  const ui = useUi();
  return (
    <div className="zoom" aria-label="Camera">
      <button className="round-btn small" onClick={() => c.camera?.zoomBy(1.25)} aria-label="Zoom in"><PlusIcon /></button>
      <span className="zoom-pct" aria-live="polite">{ui.zoomPercent}%</span>
      <button className="round-btn small" onClick={() => c.camera?.zoomBy(0.8)} aria-label="Zoom out"><MinusIcon /></button>
      <button className="round-btn small" onClick={() => c.camera?.fit()} aria-label="Fit farm to screen"><FitIcon /></button>
    </div>
  );
}
