import {expect,test} from "@jest/globals";
import {act} from "react";
import {createRoot} from "react-dom/client";
import ResearchResult from "./ResearchResult";

Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});
const build=(message:string)=>{
  const div=document.createElement("div");
  const root=createRoot(div);
  act(()=>root.render(<ResearchResult message={message}/>));
  const copy=div.cloneNode(true) as HTMLDivElement;
  act(()=>root.unmount());
  return copy;
};
test("a dashboard result separates three hooks and a TfL citation",()=>{
  const url="https://content.tfl.gov.uk/research-guide-6-disused-underground-stations.pdf";
  for(const prefix of ["","Research completed Â· "]) {
    const el=build(prefix+"1. Art vault? 2. Beat the clock! 3. Buy a station? TfL p1 "+url);
    expect(el.querySelectorAll("li")).toHaveLength(3);
    expect(el.querySelector("a")?.href).toBe(url);
    expect(el.querySelector("a")?.rel).toContain("noreferrer");
    expect(el.querySelector("ol")?.textContent).not.toContain("TfL");
  }
});
test("keep numbers, unsupported sources and untrusted text inert",()=>{
  for(const t of ["1. A 2. B 3. C 4. D","Price 1.25","javascript:alert(1)","https://content.tfl.gov.uk.evil.example/test","https://content.tfl.gov.uk@evil.example/test","https://localhost/a","https://999.999.999.999/test","<img src=x>","https://www.gov.uk/a/../fake"]){
    const el=build(t);
    expect(el.textContent).toBe(t);
    expect(el.querySelector("a,ol,img")).toBeNull();
  }
});
