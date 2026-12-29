import { shortSubject } from './guidedBrief';
import { cuts } from './direction';
import { topics } from './topics';
import { formats, initial, type Project } from './local';

export function sample(): Project {
  return {
    ...initial(),
    title: 'Steadier phone shots',
    idea: 'Steadier phone shots',
    words: [
      'Is your footage shaky?',
      'Tuck both elbows against your ribs.',
      'Breathe out gently as you film.',
    ],
  };
}
export function Starter({
  p,
  patch,
  busy,
  advance,
}: {
  p: Project;
  patch: (changes: Partial<Project>) => void;
  busy: boolean;
  advance: (upload: boolean) => void;
}) {
  const topic = topics.find((item) => item.style === p.style);
  const times = cuts(p).map(t => Math.round(t * 100) / 100);
  return (
    <fieldset className="controls firstCopy" disabled={busy}>
      <legend>1 · Shape your story</legend>
      <p>
        {topic?.hint ??
          (p.style === 'Explainer' ? 'Check the opening, show one concrete detail and give the viewer a useful ending.' : 'Teach one thing in 12 seconds. Try this filming tip or swap in a problem you know how to solve.')}
      </p>
      <label>
        Topic
        <textarea rows={3} style={{height:"auto",minHeight:"5em",resize:"vertical"}}
          maxLength={64}
          value={p.title}
          onChange={(e) => patch({ title: e.target.value.replace(/[\r\n]+/g," "), idea: shortSubject(e.target.value) })}
        />
      </label>
      {(topic?.prompts ?? ['Opening question', 'One useful tip', 'What to try next']).map(
        (name, i) => (
          <label key={name}>
            <span>
              {times[i]}–{times[i+1]}s
            </span>
            {name}
            <textarea rows={3} style={{height:"auto",minHeight:"5em",resize:"vertical"}}
              maxLength={64}
              value={p.words[i]}
              onChange={(e) =>
                patch({ words: p.words.map((w, j) => (i === j ? e.target.value.replace(/[\r\n]+/g," ") : w)) })
              }
            />
          </label>
        ),
      )}
      <label>
        Where will people watch?
        <select
          value={p.ratio}
          onChange={(e) => patch({ ratio: e.target.value as Project['ratio'] })}
        >
          {Object.keys(formats).map((r, i) => (
            <option key={r} value={r}>
              {
                [
                  'Vertical · Reels, Shorts and TikTok',
                  'Square · feed posts',
                  'Landscape · widescreen video',
                ][i]
              }
            </option>
          ))}
        </select>
      </label>
      <button onClick={() => advance(true)}>Use my own footage</button>
      <p>Opens the full editor with these words. You can add a clip, photo or recording you own.</p>
    </fieldset>
  );
}
