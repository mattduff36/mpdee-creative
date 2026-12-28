import {validate, safeText, type Beat} from './timeline';

export function propose(rows:Beat[], request:string) {
  validate(rows);
  const command=request.trim();
  if(command.length>160) throw Error('Use a shorter instruction.');
  let index=0;
  let update:Partial<Beat>;
  const text=command.match(/^change (?:the )?(opening|ending|scene [1-9]\d?) to (.+)$/i);
  const trim=command.match(/^shorten (?:the )?ending by ([1-9]) seconds?\.?$/i);
  if(/^make (?:the )?opening more dramatic\.?$/i.test(command)) {
    update={accent:true};
  } else if(text){
    const target=text[1].toLowerCase();
    index=target==='opening'?0:target==='ending'?rows.length-1:Number(target.split(' ')[1])-1;
    if(!rows[index]) throw Error('Choose a scene in this story.');
    if(safeText(text[2])!==text[2]) throw Error('Use one plain line of text.');
    update={text:text[2]};
  } else if(trim) {
    index=rows.length-1;
    update={end:Math.round(1000*(rows[index].end-Number(trim[1])))/1000};
  } else throw Error('Try one of the examples or edit the scene directly.');
  const before=rows[index],after={...before,...update};
  const next=validate(rows.map((row,i)=>i===index?after:row));
  if(after.text===before.text && after.end===before.end && after.accent===before.accent) throw Error('This edit is already in place.');
  if(!update.accent && after.text.length/(after.end-after.start)>20) throw Error('This would be too fast to read. Shorten the caption or give it more time.');
  return {index,next,before,after};
}
