import type { PlotPhase } from '../domain/crops';

export interface TutorialStep {
  title: string;
  text: string;
  /** Which plot the arrow points at. */
  target?: PlotPhase;
  /** What finishes the step: a command type, looking at a growing crop, or the Next button. */
  doneBy: 'HARVEST' | 'REPLOW' | 'PLANT' | 'INSPECT' | 'NEXT';
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  { title: 'Welcome to your farm!', text: 'Some strawberries are ripe. Click a ripe plot to harvest it.', target: 'ripe', doneBy: 'HARVEST' },
  { title: 'Plow the land', text: 'Pick the Plow from the tools, then click the empty plot to plow it again. Plowing costs 15 coins.', target: 'fallow', doneBy: 'REPLOW' },
  { title: 'Plant seeds', text: 'Click a plowed plot, then choose Strawberries in the market. You pay when the seeds go in.', target: 'plowed', doneBy: 'PLANT' },
  { title: 'Real time', text: 'Crops grow in real time, even when the game is closed. Point at (or tap) a growing crop to see how long is left.', target: 'growing', doneBy: 'INSPECT' },
  { title: 'Your farm strip', text: 'Down here is your farm card. Visiting neighbours will come in a later version.', doneBy: 'NEXT' },
  { title: "You're a farmer now!", text: 'Harvest before crops wither, plant more, and earn coins to grow your farm. Have fun!', doneBy: 'NEXT' },
];
