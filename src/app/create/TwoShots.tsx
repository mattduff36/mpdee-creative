'use client'
import {useEffect,useRef,useState} from 'react'
import {mount} from './mountBoard'
export default function TwoShots({blocked,useCut}:{blocked:boolean,useCut:(file:File)=>Promise<void>}){
 const dialog=useRef<HTMLDialogElement>(null),panel=useRef<HTMLDivElement>(null)
 const action=useRef(useCut),[opened,show]=useState(false)
 const [error,setError]=useState('')
 useEffect(()=>{action.current=useCut},[useCut])
 useEffect(()=>{
  if(!opened||!panel.current||!dialog.current)return
  const d=dialog.current
  d.showModal()
  const root=panel.current.shadowRoot||panel.current.attachShadow({mode:'open'})
  const release=mount(root,async f=>{
    setError('')
    try{await action.current(f)}
    catch{setError('The editor could not load this cut. You can still download it here.')}
  })
  return ()=>{release();d.close()}
 },[opened])
 return <><button type="button" disabled={blocked} onClick={()=>show(true)}>Combine a photo and video</button>
 <dialog ref={dialog} aria-label="Two shots" style={{width:'min(92vw,650px)',maxHeight:'88dvh',padding:8,border:0}} onCancel={e=>{e.preventDefault();show(false)}}>
 <button type="button" onClick={()=>show(false)}>Close and discard shots</button>
 <div ref={panel}/><p role="status">{error}</p>
 </dialog></>
}
