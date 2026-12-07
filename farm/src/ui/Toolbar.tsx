import type { ReactElement } from 'react';
import { BoxIcon, HandIcon, MarketIcon, MoveIcon, PlowIcon, SellIcon, PlusIcon, MinusIcon, FitIcon } from './icons';
import type { Tool } from './controller';
import { useController, useUi } from './hooks';
import { AtlasThumb } from './AtlasThumb';
import { VehicleTool } from './Progress';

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
  const seed = ui.seedId ? c.store.catalog.crops[ui.seedId] : null;
  const pick = (t: Tool) => () => c.setTool(t);
  return (
    <nav className="toolbar" aria-label="Farming tools">
      <ToolButton label="Multi-tool" keyHint="1" active={ui.tool === 'multi'} onClick={pick('multi')}><HandIcon /></ToolButton>
      <ToolButton label="Plow" keyHint="2" active={ui.tool === 'plow'} onClick={pick('plow')}><PlowIcon /></ToolButton>
      {seed && (
        <ToolButton label={seed.name} keyHint="3" active={ui.tool === 'seed'} onClick={pick('seed')}>
          <AtlasThumb frame={`icon.${seed.art}`} size={36} alt="" />
        </ToolButton>
      )}
      <VehicleTool />
      <ToolButton label="Move" keyHint="4" active={ui.tool === 'move'} onClick={pick('move')}><MoveIcon /></ToolButton>
      <ToolButton label="Sell" keyHint="5" active={ui.tool === 'sell'} onClick={pick('sell')}><SellIcon /></ToolButton>
      <ToolButton label="Storage" keyHint="B" active={ui.storageOpen} onClick={() => c.openStorage()}><BoxIcon /></ToolButton>
      <ToolButton label="Market" keyHint="M" active={!!ui.market} onClick={() => c.openMarket('seeds')}><MarketIcon /></ToolButton>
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
