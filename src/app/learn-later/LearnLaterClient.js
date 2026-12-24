"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, Search, Folder, BookOpen, FileText, Bell } from "lucide-react";
import { authFetch } from "@/lib/clientAuth";
import { removeItemFromLearnLaterStorage } from "@/lib/clientLearnLater";
import "./styles/LearnLater.css";

const categories = {all:"All", "study-material":"Study Materials", "question-paper":"Question Papers", resource:"Resources", update:"Updates"};
const icons = {resource:Folder, update:Bell, "study-material":BookOpen, "question-paper":FileText};
const size = 20;
function safePath(value) {
  if (!value) return null;
  try {
    const url = new URL(value, location.origin);
    return url.origin === location.origin && /^\/(resources|works|updates|materials|qp)(\/|$)/.test(url.pathname)
      ? url.pathname.replace(/^\/works\b/, "/resources") + url.search : null;
  } catch { return null; }
}
function highlight(text, query) {
  const terms = query.toLowerCase().match(/[\p{L}\p{N}]+/gu);
  if (!terms?.length) return text;
  return String(text).split(new RegExp("(" + terms.join("|") + ")", "ig")).map((part,i) =>
    i % 2 ? <mark key={i}>{part}</mark> : part);
}
export default function LearnLaterClient() {
  const [query,Q]=useState(""), [term,T]=useState(""), [type,F]=useState("all"), [sort,S]=useState(""), [page,P]=useState(1);
  const [grid,G]=useState(false), [revision,R]=useState(0), [data,D]=useState(null), [status,A]=useState("loading"), [notice,N]=useState("");
  useEffect(()=>{const timer=setTimeout(()=>{T(query.trim());P(1)},300);return ()=>clearTimeout(timer)},[query]);
  useEffect(()=>{
    const controller=new AbortController();
    async function load(){
      A("loading");
      try {
        const params=new URLSearchParams({q:term,type,sort:sort || (term?"relevance":"newest"),page,limit:size});
        const res=await authFetch("/api/learn-later?"+params,{signal:controller.signal,cache:"no-store"});
        if(controller.signal.aborted)return;
        if(res.status===401){D(null);A("auth");return}
        if(!res.ok)throw Error();
        const body=await res.json();
        if(controller.signal.aborted)return;
        if(page>1 && !body.items.length){P(Math.max(1,Math.ceil(body.total/size)));return}
        D(body);A("ready");
      }catch{if(!controller.signal.aborted)A("error")}
    }
    load();return ()=>controller.abort();
  },[term,type,sort,page,revision]);
  async function remove(item){
    D(old=>({...old,items:old.items.filter(it=>it.itemId!==item.itemId)}));
    try{
      const res=await authFetch("/api/learn-later/"+encodeURIComponent(item.itemId),{method:"DELETE"});
      if(!res.ok)throw Error();
      removeItemFromLearnLaterStorage(item.type,item.targetId,item.itemId);
      N("Bookmark removed");
    }catch{N("Could not remove bookmark")}
    finally{R(v=>v+1)}
  }
  return <main className="ll-page-container"><section className="ll-main ll-dashboard">
    <header><h1><Bookmark aria-hidden="true"/> Learn Later</h1><p>Your saved resources, ready when you are.</p>
    {data && <span>{data.counts.all} saved</span>}</header>
    <div className="ll-search-wrap"><Search aria-hidden="true"/><input className="ll-search-input" aria-label="Search saved resources" placeholder="Search saved materials, subjects, question papers..." maxLength={200} value={query} onChange={e=>Q(e.target.value)}/>{query && <button onClick={()=>Q("")}>Clear</button>}</div>
    <div className="ll-controls">{Object.entries(categories).map(([key,label])=><button key={key} aria-pressed={type===key} onClick={()=>{F(key);P(1)}}>{label}</button>)}
    <select aria-label="Sort saved resources" value={sort || (term?"relevance":"newest")} onChange={e=>{S(e.target.value);P(1)}}>
    {term && <option value="relevance">Relevance</option>}<option value="newest">Recently saved</option><option value="oldest">Oldest saved</option><option value="az">Title A–Z</option><option value="za">Title Z–A</option></select>
    <button className="ll-grid-toggle" aria-pressed={grid} onClick={()=>G(!grid)}>Grid view</button></div>
    <div role="status">{notice}</div>
    {status==="auth"?<Link href="/login?redirect=/learn-later">Sign in to view saved resources</Link>:status==="error"?<p>Could not load saved resources. <button onClick={()=>R(v=>v+1)}>Retry</button></p>:status==="loading"?<div aria-label="Loading saved resources" aria-busy="true" className="ll-skeleton-line"/>:<>
    {term && <p role="status">{data.total} results</p>}
    {!data.items.length && <p>{term || type!=="all"?"No matching saved resources.":"Your saved list is empty."} <Link href="/resources">Explore Resources</Link></p>}
    <div className={grid?"ll-results ll-grid":"ll-results"}>{data.items.map(item=>{
      const Icon=icons[item.type] || Folder, path=safePath(item.url), meta=item.metadata || {};
      return <article key={item.itemId} className="ll-entry"><Icon aria-hidden="true" color={item.type==="question-paper"?"#b77908":"var(--ll-blue)"}/><div>
      <small>{categories[item.type]} {item.createdAt && " · "+new Date(item.createdAt).toLocaleDateString()}</small>
      <h2>{path?<Link href={path}>{highlight(item.title,term)}</Link>:item.title}</h2>
      {!path && <span>Resource unavailable</span>}
      <p>{[item.subtitle,meta.subjectName,meta.courseName,meta.semester,meta.fileType].filter(x=>typeof x==="string" || typeof x==="number").join(" · ")}</p>
      {item.description && <p>{highlight(item.description,term)}</p>}
      </div><details><summary aria-label={"Actions for "+item.title}>•••</summary>
      {path && <button onClick={async()=>{try{await navigator.clipboard.writeText(new URL(path,location.origin).href);N("Link copied")}catch{N("Could not copy link")}}}>Copy share link</button>}
      <button onClick={()=>remove(item)}>Remove bookmark</button></details></article>
    })}</div>
    {data.total>size && <nav aria-label="Saved resource pages"><button disabled={page===1} onClick={()=>P(page-1)}>Previous</button> {page} / {Math.ceil(data.total/size)} <button disabled={page*size>=data.total} onClick={()=>P(page+1)}>Next</button></nav>}</>}
  </section></main>
}
