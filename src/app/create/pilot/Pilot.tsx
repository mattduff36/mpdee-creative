'use client';

import Cloud from '../Cloud';
import {initial} from '../local';

export default function Pilot(){
  return <Cloud pilot draft={initial()} blocked={false} open={()=>{}} tag={()=>{}} apply={()=>{}} onAccount={()=>{}}/>;
}
