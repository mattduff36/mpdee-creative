import type {ReactNode} from "react";

// Only convert bare HTTPS citations from reviewed sources. Never resolve a URL server-side.
function citation(text: string): ReactNode {
  const match = /(?:^|\s)(https:\/\/[a-z0-9.-]+\/[a-zA-Z0-9_./-]+(?:#page=\d+)?)\s*$/.exec(text);
  if (!match) return text;
  const address = match[1];
  let url: URL;
  try { url = new URL(address); } catch { return text; }
  if (!["content.tfl.gov.uk", "tfl.gov.uk", "www.gov.uk", "www.nps.gov", "animals.sandiegozoo.org"].includes(url.hostname)
      || address !== url.href || !url.pathname.split("/").pop()) return text;
  return <>{text.slice(0,match.index)}{" "}<a href={address} rel="noopener noreferrer" target="_blank"
    style={{textDecoration:"underline", display:"inline-block", paddingBlock:"0.6rem", overflowWrap:"anywhere",maxWidth:"100%"}}
    aria-label={"Read source on " + url.hostname + " (opens in new tab)"}>{url.hostname} {"\u2197"}</a></>;
}

export default function ResearchResult({message, actions}: {message: string; actions?: ReactNode[]}) {
  const match = /(?:^|\s)1\.\s+(.+?)\s+2\.\s+(.+?)\s+3\.\s+(.+)$/.exec(message.replace(/[\r\n]/g,' '));
  if (!match || /(?:^|\s)4\.\s/.test(match[3])) return <p style={{overflowWrap:"anywhere"}}>{citation(message)}</p>;
  const prefix = message.slice(0,match.index).trim();
  const source = /\s+([A-Za-z][\w -]{0,28}\s+p\.?\s*\d+\s+https:\/\/\S+)\s*$/.exec(match[3]);
  const points = [match[1],match[2],source ? match[3].slice(0,source.index) : match[3]];
  return <div style={{overflowWrap:"anywhere",lineHeight:1.55}}>
    {prefix && <p>{prefix}</p>}
    <ol aria-label="Research ideas" style={{listStyle:"decimal",paddingInlineStart:"1.5rem"}}>
      {points.map((point,index) => <li key={index} style={{marginBlock:"0.55rem"}}>{citation(point)}{actions?.[index]}</li>)}
    </ol>
    {source && <p>{citation(source[1])}</p>}
  </div>;
}
