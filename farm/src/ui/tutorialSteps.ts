/** What a tutorial step points at: one of the raid loop's own buildings. */
export type TutorialTarget = 'silo' | 'barn' | 'haystack';

export interface TutorialStep {
  title: string;
  text: string;
  target?: TutorialTarget;
  /** What finishes the step: opening that building's window, opening Edit farm, or the Next button. */
  doneBy: 'OPEN_SILO' | 'OPEN_BARN' | 'OPEN_STACK' | 'EDIT' | 'NEXT';
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  { title: 'Welcome to your farm!', text: 'Your fields grow food every minute, even when the game is closed. It all goes into the Feed Silo. Tap the silo to look inside.', target: 'silo', doneBy: 'OPEN_SILO' },
  { title: 'Your animal army', text: 'Your animals live in the Red Barn and eat from the silo. Each animal eats its own crop, and hungry animals can’t raid. Tap the barn.', target: 'barn', doneBy: 'OPEN_BARN' },
  { title: 'Hide your needles', text: 'Raiders will hunt for the needles hidden in your haystacks. Hay fields make the stacks bigger. Tap a haystack.', target: 'haystack', doneBy: 'OPEN_STACK' },
  { title: 'Make it yours', text: 'Press Edit farm, then drag anything to a new spot. Press Save when you like it.', doneBy: 'EDIT' },
  { title: 'Follow your goals', text: 'The goal card at the bottom always shows what to do next, and pays coins and XP. Tap your level star any time to see how to level up.', doneBy: 'NEXT' },
];
