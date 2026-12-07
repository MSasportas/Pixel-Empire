import { AtlasThumb } from './AtlasThumb';
import { useController, useFarm, useUi } from './hooks';
import { TUTORIAL_STEPS } from './tutorialSteps';

/** Short, skippable first-time guide. Progress is saved, so a reload resumes it. */
export function Tutorial() {
  const c = useController();
  const { state, readOnly } = useFarm();
  const ui = useUi();
  if (state.tutorial.done || readOnly || ui.market || ui.settingsOpen) return null;
  const i = state.tutorial.step;
  const step = TUTORIAL_STEPS[i];
  if (!step) return null;
  return (
    <aside className="tutorial" aria-live="polite" aria-label="Farming tips">
      <div className="tut-face"><AtlasThumb frame="avatar.farmer" size={56} alt="" /></div>
      <div className="tut-body">
        <div className="tut-count">Tip {i + 1} of {TUTORIAL_STEPS.length}</div>
        <b>{step.title}</b>
        <p>{step.text}</p>
        <div className="row">
          {step.doneBy === 'NEXT' && (
            <button className="btn go" onClick={() => void c.setTutorial(i + 1)}>
              {i + 1 === TUTORIAL_STEPS.length ? "Let's farm!" : 'Next'}
            </button>
          )}
          {i + 1 < TUTORIAL_STEPS.length && (
            <button className="btn ghost" onClick={() => c.skipTutorial()}>Skip tips</button>
          )}
        </div>
      </div>
    </aside>
  );
}
