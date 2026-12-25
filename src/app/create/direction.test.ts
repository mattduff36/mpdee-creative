/** @jest-environment node */
import { test, expect } from '@jest/globals';
import { readings, subject, cuts, sceneAt, sceneSeek } from './direction';
import { initial, cues } from './local';
import { guidedProject } from './guidedBrief';

const p = {...initial(), style:'Explainer', idea:'Canal history', words:['Look up.', 'A much longer caption needs more reading time than the first.', 'Take another look.']};
test('subtitle and canvas transitions share the same exact boundaries',()=>{
  const b=cuts(p);
  expect(b[2]-b[1]).toBeGreaterThan(b[1]);
  expect(b[3]).toBe(12);
  for (const i of [0,1,2]) {
    expect(sceneAt(p,b[i]).i).toBe(i);
    expect(sceneAt(p,sceneSeek(p,i)).i).toBe(i);
    expect(sceneAt(p,b[i+1]-.001).i).toBe(i);
    expect(cues(p)).toContain(new Date(Math.round(b[i]*1000)).toISOString().slice(11,23).replace('.',','));
  }
});
test('preserves footage timing and other templates',()=>{
  for(const changes of [{source:true},{style:'Dispatch'},{idea:'Plumbing'}])
    expect(cuts({...p,...changes})).toEqual([0,4,8,12]);
  expect(subject('Scarcity')).toBeNull();
});
test.each([['Railway walks','atlas'],['Motor car','garage'],['Café','cup']])('keeps a chosen ending for %s', (topic,kind)=>{
  expect(subject(topic)).toBe(kind);
  const draft=guidedProject({topic,detail:'One detail',time:'short',audience:'',objective:'teach',production:'text'},0,'What changed?', '  Look again.  ');
  expect(draft?.words).toEqual(['What changed?','One detail','Look again.']);
  expect(Object.values(draft!.notes!).every(note=>note.includes('Look again.'))).toBe(true);
});

test('mileage direction follows supplied readings, never a price or date',()=>{
  const read=(detail:string)=>readings({...p,idea:'Mileage',words:['',detail,'']});
  expect(read('From 52,000 to 41,000.')).toEqual({start:'52,000',finish:'41,000',fall:true});
  expect(read('From 20000 to 30000')?.fall).toBe(false);
  for(const other of ['From 2019 to 2020','From £30,000 to £40,000','From 50000 to 30000.25','From 10,000 to 12,00']) expect(read(other)).toBeNull();
});
