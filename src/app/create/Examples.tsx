import { useEffect, useRef } from 'react';
import { draw, initial, type Project } from './local';
import { topics } from './topics';
import { sample } from './Starter';
function poster(style: string) {
  const topic = topics.find((item) => item.style === style);
  if (!topic) return sample();
  return {
    ...initial(),
    style: topic.style,
    title: topic.title,
    kind: topic.kind,
    idea: topic.title,
    colour: topic.colour,
    end: topic.seconds,
    words: [...topic.words],
  };
}
function Cover({ style }: { style: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const draft = poster(style);
    draft.ratio = 'Square';
    const tmp = document.createElement('canvas');
    draw(tmp, draft, draft.end * (style === 'Dressing' ? 0.555 : 0.18));
    const c = ref.current?.getContext('2d');
    if (style === 'Sunset') c?.drawImage(tmp, 54, 142, 612, 306, 0, 0, 320, 160);
    else c?.drawImage(tmp, 40, 159, 600, 300, 0, 0, 320, 160);
    tmp.width = 0;
  }, [style]);
  return <canvas aria-hidden="true" width="320" height="160" ref={ref} />;
}
export default function Examples({
  p,
  choose,
  busy,
  preview,
}: {
  p: Project;
  choose: (project: Project) => void;
  busy: boolean;
  preview?: () => void;
}) {
  const edits = useRef(new Map<string, Project>());
  const list = [{ style: 'Sunset', label: 'Filming tip', seconds: 12 }, ...topics];
  return (
    <fieldset disabled={busy} className="examples">
      <legend>Choose a starter</legend>
      <div className="topicRow">
        {list.map((t) => (
          <button
            type="button"
            key={t.style}
            aria-pressed={t.style === p.style}
            onClick={() => {
              if (t.style === p.style) return;
              edits.current.set(p.style, p);
              choose(edits.current.get(t.style) ?? poster(t.style));
            }}
          >
            <Cover style={t.style} />
            <strong>{t.label}</strong>
            <span>{t.seconds} sec</span>
          </button>
        ))}
      </div>
      <button type="button" disabled={!preview} onClick={preview}>
        Play selected story
      </button>
      <small>
        Switch starters to compare. Only the selected project continues to the full editor.
      </small>
    </fieldset>
  );
}
