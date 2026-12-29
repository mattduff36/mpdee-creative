import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import '@testing-library/jest-dom/jest-globals';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import { guidedProject, makeGuidance, type CreatorBrief } from './guidedBrief';

jest.mock('./Examples', () => () => null);
jest.mock('./Cloud', () => () => null);
jest.mock('./Library', () => () => null);
jest.mock('./local', () => {
  Object.assign(globalThis, { TextEncoder: require('util').TextEncoder });
  const actual = jest.requireActual<typeof import('./local')>('./local');
  return { ...actual, draw: jest.fn() };
});
jest.mock('./Starter', () => {
  const actual = jest.requireActual<typeof import('./Starter')>('./Starter');
  return {
    ...actual,
    sample: () => ({ ...actual.sample(), notes: { YouTube: 'Previous YouTube', Instagram: 'Previous Instagram', Facebook: 'Previous Facebook', TikTok: 'Previous TikTok' } }),
  };
});

// Load after installing the DOM fixtures even with transforms that do not hoist jest.mock.
const Editor = require('./Editor').default as typeof import('./Editor').default;

const brief: CreatorBrief = {
  topic: 'Hidden Britain', audience: '', objective: 'teach', time: 'short', production: 'text', detail: '',
};

test('gives three specific directions for history, cars, cafes and arbitrary topics without invented facts', () => {
  for (const [topic, expected] of [
    ['Hidden Britain', 'street detail'],
    ['classic cars', 'dashboard'],
    ['local cafes', 'drink being prepared'],
    ['pottery', 'pottery'],
  ]) {
    const result = makeGuidance({ ...brief, topic });
    expect(result?.directions).toHaveLength(3);
    expect(result?.directions.every((direction) => direction.ideas.length === 3)).toBe(true);
    expect(JSON.stringify(result)).toContain(expected);
    expect(result?.recommended).toBe(0);
  }
  expect(makeGuidance({ ...brief, topic: '   ' })).toBeNull();
  expect(guidedProject({ ...brief, topic: '' }, 0, '')).toBeNull();
  expect(guidedProject(brief, 3, '')).toBeNull();
  expect(makeGuidance({ ...brief, objective: 'document', time: 'long', production: 'voice' }))
    .toMatchObject({ recommended: 1, format: expect.stringContaining('own optional WAV'), plan: expect.stringContaining('Two videos') });
});

test('bounds long and hostile text, carries supplied details and makes four editable notes', () => {
  const input = '<img src=x onerror=alert(1)>' + 'x'.repeat(200);
  const draft = guidedProject({ ...brief, topic: input, audience: input, detail: 'Verified detail' }, 2, input);
  expect(draft?.title).toHaveLength(64);
  expect(draft?.idea).toHaveLength(44);
  expect(draft?.words?.[0]).toHaveLength(64);
  expect(draft?.words?.[1]).toBe('Verified detail');
  expect(Object.keys(draft?.notes || {})).toEqual(['YouTube', 'Instagram', 'Facebook', 'TikTok']);
  expect(Object.values(draft?.notes || {}).every((note) => note.includes('Verified detail') && !note.includes('Replace prompts'))).toBe(true);
});

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  window.scrollTo = jest.fn();
  window.requestAnimationFrame = jest.fn(() => 0);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function input(label: string): HTMLInputElement | HTMLTextAreaElement {
  const element = Array.from(container.querySelectorAll('label')).find((item) => item.textContent?.includes(label));
  const field = element?.querySelector<HTMLInputElement|HTMLTextAreaElement>('input,textarea');
  if (!field) throw new Error(`Input not found: ${label}`);
  return field;
}

function change(field: HTMLInputElement | HTMLTextAreaElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')?.set?.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function click(text: string) {
  const button = Array.from(container.querySelectorAll('button')).find((item) => item.textContent?.includes(text));
  if (!button) throw new Error(`Button not found: ${text}`);
  act(() => button.click());
}

test('applies selected direction safely, resets rights, and undoes prior edits including notes', () => {
  act(() => root.render(<Editor starter />));
  change(input('Topic'), 'My manual topic');
  const rights = input('I have the rights') as HTMLInputElement;
  act(() => rights.click());
  expect(rights.checked).toBe(true);
  change(input('Your topic'), '<img src=x onerror=alert(1)>');
  click('Show my starting plan');
  expect(container.querySelector('img')).toBeNull();
  const radios = container.querySelectorAll<HTMLInputElement>('input[name="creator-direction"]');
  act(() => radios[1].click());
  change(input('Opening hook'), 'My own hook');
  click('Use this direction');
  click('Use this direction');
  expect(input('Topic').value).toBe('<img src=x onerror=alert(1)>');
  expect(input('Opening question').value).toBe('My own hook');
  expect(rights.checked).toBe(false);
  expect(container).toHaveTextContent('Undo starting plan');
  click('Use my own footage');
  const select = Array.from(container.querySelectorAll('label'))
    .find((label) => label.textContent?.trim().startsWith('Destination'))?.querySelector('select');
  if (!select) throw new Error('Destination not found');
  for (const network of ['YouTube', 'Instagram', 'Facebook', 'TikTok']) {
    act(() => {
      select.value = network;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.querySelector('textarea')?.value).toContain('My own hook');
    expect(container.querySelector('textarea')?.value).toContain('A personal perspective');
  }
  click('Undo starting plan');
  expect(input('Video title').value).toBe('My manual topic');
  for (const network of ['YouTube', 'Instagram', 'Facebook', 'TikTok']) {
    act(() => {
      select.value = network;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.querySelector('textarea')?.value).toBe('Previous ' + network);
  }
  expect((input('I have the rights') as HTMLInputElement).checked).toBe(false);
  expect(container).not.toHaveTextContent('Undo starting plan');
});

test('preserves the actual question and answers the canal example in the scenes',()=>{
  for (const choice of [0,1,2]) {
    const d=guidedProject({...brief,topic:'Why do canals have paths beside them?'},choice,'');
    expect(d?.words?.[1]).toMatch(/Horses.*pulling boats/);
    expect(d?.words?.join(' ')).not.toMatch(/landmark|older map/);
    expect(d?.idea).toBe('Canal towpath');
  }
});
test('keeps complete hooks and graphic labels for classes outside the example',()=>{
  for(const topic of ['Saturday pottery class','Thursday weaving workshop','Tuesday coding lesson']){
    const d=guidedProject({...brief,topic:'A short video about our '+topic+' for beginners',detail:'All tools are included.'},0,'');
    expect(d?.words).toEqual(['Your first '+topic+'?','All tools are included.','What would you like to try in your first session?']);
    expect(d?.idea).toBe(topic);
  }
  for (const topic of ['What were canal towpaths used for?', 'Why is it called a towpath?', 'Why did canals need a path?'])
    expect(guidedProject({...brief,topic},0,'')?.words?.[1]).toMatch(/Horses walked/);
  expect(makeGuidance({...brief,topic:'Why are canal towpaths closed today?'})?.needsAnswer).toBe(true);
  const question={...brief,topic:'Why do leaves turn red?'};
  expect(makeGuidance(question)?.needsAnswer).toBe(true);
  expect(makeGuidance({...question,detail:'Checked answer'})?.needsAnswer).toBe(false);
});
