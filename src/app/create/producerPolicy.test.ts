import {test,expect} from "@jest/globals";
import {supervise,followUp,polish,type Problem} from "./producerPolicy";
const p:Problem={mode:"Work with me",issue:"search",stage:"Visual direction",repairs:0,spent:120000,upperBound:80000,lane:"owner",remaining:300000,identity:true,consent:true,rights:true,facts:true,knownReceipt:true,format:"motion",stillVerified:true,attemptQueries:["station down street"],priorQueries:["Down Street station"],matches:["old"],previousMatches:["old"]};
test("repeated and reversed Down Street terms do not buy another call",()=>{
 expect(supervise({...p,stillVerified:false}).action).toBe("ask");
 expect(supervise({...p,attemptQueries:["new angle"]}).action).toBe("ask");
 expect(supervise({...p,matches:["new"]}).action).toBe("ask");
});
test("a verified still of Aldwych respects exact motion even when delegated",()=>{
 expect(supervise({...p,mode:"You decide"}).action).toBe("ask");
 expect(supervise({...p,format:"mixed"})).toMatchObject({action:"repair",queries:[]});
 expect(supervise({...p,format:"mixed",mode:"Let me direct"}).action).toBe("approve");
});
test("hard stops take precedence",()=>{
 for(const patch of [{identity:false},{rights:false},{facts:false},{consent:false},{knownReceipt:false},{spent:220001},{remaining:79999},{upperBound:NaN},{repairs:1}])expect(supervise({...p,...patch}).action).toBe("hold");
 expect(supervise({...p,spent:420000,lane:"invited",issue:"caption"}).action).toBe("repair");
});
test("unseen topic gets a different bounded search and new review",()=>{
 const a=supervise({...p,matches:[],previousMatches:[],attemptQueries:["orchard pear","pear orchard","pear press"]});
 expect(a).toMatchObject({action:"repair",queries:["orchard pear","pear press"]});
 if(a.action==="repair")expect(a.recheck).toContain("independent review");
 for(const issue of ["speech","script","caption","pacing","hook","ending","picture"] as const)
 expect(supervise({...p,issue}).action).toBe("repair");
});
test("café asks only for missing evidence, incomplete repair stays held",()=>{
 const b={topic:"Café",objective:"invite",audience:"",production:"text",time:"short",detail:""} as const;
 expect(followUp(b)).toContain("experience");expect(followUp({...b,detail:"We bake here."})).toBe("");
 expect(polish(["Why?","We bake here.","Why?"])?.[2]).toContain("check");
 expect(polish(["x","x","x"])).toBeNull();
});

import {guidedProject} from './guidedBrief';
test("café detail changes the hook, notes and ending without inventing offers",()=>{
 const brief={topic:"Café by the harbour",objective:"teach",audience:"",production:"text",time:"short",detail:"We bake sourdough every morning."} as const;
 const p=guidedProject(brief,0,"");
 expect(p?.words?.[0]).toContain("baking");
 expect(p?.words?.[1]).toBe(brief.detail);
 expect(JSON.stringify(p)).not.toMatch(/cup|discount|free/i);
 expect(guidedProject(brief,0,"Exact opener","Exact closer")?.words).toEqual(["Exact opener",brief.detail,"Exact closer"]);
});
