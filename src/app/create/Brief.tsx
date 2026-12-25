import { useState } from 'react';
import { modes } from './motion';
import type { Project } from './local';
export default function Brief({ p, apply }: { p: Project; apply: (v: Partial<Project>) => void }) {
  const [choice, pick] = useState(0),
    [detail, step] = useState(''),
    [result, end] = useState('');
  const fields = [
    ['Key step', 'How to check it'],
    ['Feature to demonstrate', 'What to try'],
    ['When or where', 'Next step'],
  ][choice];
  const example = [
    ['Enter =MOD(B2-A2,1)', 'Check 22:00 to 06:00 gives 8 hours.'],
    ['Slide the light onto the clip.', 'Try both brightness settings.'],
    ['Saturday at the village hall.', 'Bring a notebook.'],
  ][choice];
  return (
    <fieldset className="briefForm">
      <legend>Build three scenes</legend>
      <p>
        Use your idea above. These templates arrange your words on this device. They don’t generate
        or verify facts.
      </p>
      <div className="motionChoices">
        {modes.map((m, j) => (
          <button key={m} aria-pressed={choice === j} onClick={() => pick(j)}>
            {['Lesson', 'Product demo', 'Announcement'][j]}
          </button>
        ))}
      </div>
      <label>
        {fields[0]}
        <input
          value={detail}
          placeholder={example[0]}
          maxLength={64}
          onChange={(e) => step(e.target.value)}
        />
      </label>
      <label>
        {fields[1]}
        <input
          value={result}
          placeholder={example[1]}
          maxLength={64}
          onChange={(e) => end(e.target.value)}
        />
      </label>
      <button
        className="primary"
        disabled={!p.idea.trim() || !detail.trim() || !result.trim()}
        onClick={() => {
          const topic = p.idea.trim(),
            hook = ['How to ' + topic, 'Meet ' + topic, 'Coming up · ' + topic][choice];
          apply({
            kind: ['Tutorial', 'Before and after', 'Announcement'][choice],
            title: topic,
            style: modes[choice],
            words: [hook, detail.trim(), result.trim()],
          });
          step('');
          end('');
        }}
      >
        Replace title and scenes
      </button>
      <p>
        Edit the hook, key point and closing line below. Only applied scenes are saved. Check your
        post descriptions separately.
      </p>
    </fieldset>
  );
}
