import { useEffect, useRef } from 'react';
import type Phaser from 'phaser';
import { createGame } from '../render/game';
import type { SpriteManifest } from '../render/manifest';
import type { GameController } from './controller';
import { ControllerContext, useFarm, useUi } from './hooks';
import { Hud } from './Hud';
import { Market } from './Market';
import { Settings } from './Settings';
import { Toasts } from './Toasts';
import { Toolbar, ZoomControls } from './Toolbar';
import { Tooltip } from './Tooltip';
import { Tutorial } from './Tutorial';
import { LevelUp } from './LevelUp';
import { HelpOffer } from './HelpOffer';
import { PlacingBar, SellDialog, StoragePanel } from './Estate';
import { ExpandDialog, StatsWindow } from './Progress';
import { BuildingWindow, ItemsWindow } from './Depth';
import { OrderTracker } from './Contracts';

function Banner() {
  const { saveStatus, saveError, readOnly } = useFarm();
  if (readOnly) return <div className="banner">This farm is open in another tab. This tab is view only.</div>;
  if (saveStatus === 'stale') return <div className="banner bad">Your farm changed in another tab. <button onClick={() => location.reload()}>Reload</button></div>;
  if (saveStatus === 'error') return <div className="banner bad">{saveError}</div>;
  return null;
}

/** Keyboard users: when a window closes, focus goes back to what opened it (or the toolbar). */
function FocusReturn({ controller }: { controller: GameController }) {
  useUi();
  const open = controller.modalOpen();
  const opener = useRef<Element | null>(null);
  const was = useRef(false);
  useEffect(() => {
    if (open && !was.current) opener.current = document.activeElement;
    if (!open && was.current) {
      const back = opener.current instanceof HTMLElement && opener.current.isConnected && opener.current !== document.body ? opener.current : document.querySelector<HTMLElement>('.toolbar button');
      back?.focus({ preventScroll: true });
    }
    was.current = open;
  }, [open]);
  return null;
}

export function App({ controller, manifest }: { controller: GameController; manifest: SpriteManifest }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let game: Phaser.Game | null = null;
    if (host.current) game = createGame(host.current, { store: controller.store, controller, manifest });
    return () => game?.destroy(true);
  }, [controller, manifest]);

  // County Contracts: post and expire orders on time while the game is open, and on coming back to it.
  useEffect(() => {
    const tick = () => void controller.refreshBoard();
    tick();
    const t = setInterval(tick, 15_000);
    const onVis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, [controller]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea')) return;
      const cam = controller.camera;
      const k = e.key;
      if (k === 'Escape') controller.cancel();
      else if (k === '+' || k === '=') cam?.zoomBy(1.25);
      else if (k === '-' || k === '_') cam?.zoomBy(0.8);
      else if (controller.modalOpen()) return;
      else if (k === 'r' || k === 'R') controller.rotatePlacing();
      else if (k === '1') controller.setTool('multi');
      else if (k === '2') controller.setTool('plow');
      else if (k === '3' && controller.state.seedId) controller.setTool('seed');
      else if (k === 'v' || k === 'V') { const a = controller.vehicleActions(); if (a.length) controller.chooseVehicle(controller.state.vehicleAction && a.includes(controller.state.vehicleAction) ? controller.state.vehicleAction : a[0]!); }
      else if (k === '4') controller.setTool('move');
      else if (k === '5') controller.setTool('sell');
      else if (k === 'b' || k === 'B') controller.openStorage();
      else if (k === 'i' || k === 'I') controller.openItems();
      else if (k === 'm' || k === 'M') controller.openMarket('seeds');
      else if (k === 'ArrowLeft' || k === 'a') cam?.pan(-60, 0);
      else if (k === 'ArrowRight' || k === 'd') cam?.pan(60, 0);
      else if (k === 'ArrowUp' || k === 'w') cam?.pan(0, -60);
      else if (k === 'ArrowDown') cam?.pan(0, 60);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [controller]);

  return (
    <ControllerContext.Provider value={controller}>
      <div className="app">
        <div className="stage" ref={host} />
        <Hud />
        <OrderTracker />
        <Banner />
        <ZoomControls />
        <Toolbar />
        <Tutorial />
        <HelpOffer />
        <Tooltip />
        <Toasts />
        <PlacingBar />
        <Market />
        <SellDialog />
        <StoragePanel />
        <ExpandDialog />
        <StatsWindow />
        <BuildingWindow />
        <ItemsWindow />
        <Settings />
        <LevelUp />
        <FocusReturn controller={controller} />
      </div>
    </ControllerContext.Provider>
  );
}
