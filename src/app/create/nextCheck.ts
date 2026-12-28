export type Effort={cost:string;minutes:string;edits:string};
export const blank:Effort={cost:'',minutes:'',edits:''};
export function nextCheck(data:Effort,value:number,metric:string,age:number,lift:number|null) {
  const money=/^\d{1,5}(?:\.\d{1,2})?$/;
  const count=/^\d{1,4}$/;
  if(data.cost&&!money.test(data.cost)||data.edits&&!count.test(data.edits)||data.minutes&&!count.test(data.minutes))
    return 'Enter a non-negative cost in pounds with up to two decimal places. Use whole minutes and revisions.';
  const status=value===0?'Check distribution before testing another opening.':
    lift===null?'Build a comparable baseline before drawing conclusions.':
    'Compare one new opening at the same age. Keep the audience, duration and subject similar.';
  const cost=data.cost?'£'+Number(data.cost).toFixed(2):'unknown cost';
  const time=data.minutes?data.minutes+' min':'unknown time';
  const edits=data.edits?data.edits+' revisions':'unknown revisions';
  const effort=data.edits&&Number(data.edits)>1?' Review the brief before the next shoot to reduce rework.':'';
  return value+' '+metric+' at '+age+'h · '+cost+' · '+time+' · '+edits+'. '+status+effort;
}
