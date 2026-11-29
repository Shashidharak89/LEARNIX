"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { BookOpenIcon, ChevronDownIcon, SearchIcon, RocketIcon, BookOpenCheckIcon, FilesIcon, RefreshCwIcon } from "@animateicons/react/lucide";
import CategoryPicker from "./CategoryPicker";
import "./directory.css";
const Editor = dynamic(()=>import("./HelpEditor"));

function Guide({guide}) {
  const [open,setOpen] = useState(false);
  const [limit,setLimit] = useState(1);
  const sections = guide.steps.flatMap((step,index)=>{
    const parts = step.description.match(/[\s\S]{1,850}(?:\s|$)|[\s\S]{1,850}/g) || [""];
    return parts.map((text,i)=>({text,index,first:i===0,step}));
  });
  return <article className="help-widget"><button className="help-toggle" aria-expanded={open} onClick={()=>{setOpen(!open);setLimit(1);}}>{guide.title}<ChevronDownIcon size={18} /></button>
    {open && <div className="help-body">{sections.slice(0,limit).map(({text,index,first,step},i)=><div key={i}>
      {first && <strong>Step {index+1}</strong>}{text && <p>{text}</p>}
      {first && (step.phone || step.desktop) && <picture>{step.phone && <source media="(width < 500px)" srcSet={step.phone}/>}<img loading="lazy" src={step.desktop || step.phone} alt={guide.title+" — step "+(index+1)}/></picture>}
    </div>)}{limit<sections.length && <button onClick={()=>setLimit(limit+1)}>Read more</button>}</div>}
  </article>;
}

export default function HelpDirectory({management=false}) {
  const [input,setInput]=useState("");
  const searchIcon=useRef(null);
  const [search,setSearch]=useState(""), [category,setCategory]=useState([]), [page,setPage]=useState(1);
  const [data,setData]=useState({categories:[],records:[],total:0}), [busy,setBusy]=useState(true), [error,setError]=useState("");
  const [revision,refresh]=useState(0), [draft,edit]=useState(null);
  useEffect(()=>{
    const controller = new window.AbortController();
    setBusy(true); setError("");
    const timer=setTimeout(async()=>{
      try {
        const params=new window.URLSearchParams({page:String(page),size:"20",search});
        if(category.length) params.set("categories",category.join(","));
        const res=await fetch("/api/help?"+params,{signal:controller.signal,cache:"no-store"});
        if(!res.ok) throw Error("Help could not be loaded.");
        const next=await res.json();
        if(!controller.signal.aborted) {setData(next);setPage(Math.min(page,Math.max(1,Math.ceil(next.total/20))));}
      } catch(e){if(!controller.signal.aborted)setError(e.message);}
      finally {if(!controller.signal.aborted)setBusy(false);}
    },180);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[category,page,search,revision]);
  function start(kind,item={}) {edit({kind,...item});}
  const featured=[{name:"Getting Started",icon:RocketIcon,match:["getting started","/"]},{name:"Study materials",icon:BookOpenCheckIcon,match:["study materials","materials"]},{name:"Question papers",icon:FilesIcon,match:["question papers","/qp"]},{name:"Updates",icon:RefreshCwIcon,match:["updates","/updates"]}];
  const categoryFor=(feature)=>data.categories.find(c=>feature.match.some(key=>c.name.toLowerCase()===key||c.route.toLowerCase()===key));
  return <main className="help-shell"><header className="help-widget help-header"><h1>{management?"Help management":"How can we help you?"}</h1>
    {!management && <p className="help-subtitle">Find guides, answers and everything you need to know about Learnix.</p>}
    <form className="help-search" role="search" onSubmit={e=>{e.preventDefault();setSearch(input.trim());setPage(1);}}>
      <SearchIcon size={20}/><input aria-label="Search help" type="search" value={input} onChange={e=>setInput(e.target.value)} placeholder="Search help articles..."/>
      <button aria-label="Search guides" onMouseEnter={()=>{if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches) searchIcon.current?.startAnimation?.();}} onMouseLeave={()=>searchIcon.current?.stopAnimation?.()}><SearchIcon ref={searchIcon} size={18}/><span>Search</span></button>
    </form></header>
    {!management && <><h2 className="help-browse-title">Browse by category</h2><nav className="help-shortcuts" aria-label="Popular categories">{featured.map(({name,icon:Icon,match})=>{const selectedId=categoryFor({match})?.id;return <button key={name} aria-pressed={Boolean(selectedId&&category.includes(selectedId))} className="help-shortcut" onClick={()=>{if(selectedId)setCategory(category.includes(selectedId)?category.filter(id=>id!==selectedId):[...category,selectedId]);setPage(1);}}><Icon size={22}/><strong>{name}</strong><span>{name==="Getting Started"?"New to Learnix?":name==="Study materials"?"Find and download notes":name==="Question papers"?"Prepare for exams":"Campus announcements"}</span></button>;})}</nav></>}
    <div className="help-controls help-category-row"><div className="help-category-chips">{data.categories.filter(c=>!featured.some(f=>categoryFor(f)?.id===c.id)).slice(0,5).map(c=><button key={c.id} aria-pressed={category.includes(c.id)} className="help-category-chip" onClick={()=>{setCategory(category.includes(c.id)?category.filter(id=>id!==c.id):[...category,c.id]);setPage(1);}}>{c.name}</button>)}</div><CategoryPicker categories={data.categories} value={category} onChange={ids=>{setCategory(ids);setPage(1);}}/>
    {management && <><button onClick={()=>start("record")}>Add guide</button><button onClick={()=>start("category")}>Add category</button>{category && <button onClick={()=>start("category",data.categories.find(c=>c.id===category))}>Manage category</button>}</>}</div>
    {management && draft && <Editor key={draft.kind+(draft.id || "new")} draft={draft} categories={data.categories} category={category} close={()=>edit(null)} done={()=>{edit(null);setCategory("");refresh(v=>v+1);}}/>}
    {busy ? <div className="help-skeleton" role="status" aria-label="Loading guides">{[0,1,2,3].map(i=><div key={i}><span/></div>)}</div> : error ? <p role="alert">{error} <button onClick={()=>refresh(v=>v+1)}>Retry</button></p> : !data.total ? <section className="help-widget help-empty"><BookOpenIcon size={32}/><h2>{search || category.length?"No guides found":"No guides yet"}</h2><p>{search || category.length?"Try another keyword or browse all categories.":"Published Help guides will appear here."}</p>{(search || category.length) && <button onClick={()=>{setInput("");setSearch("");setCategory([]);setPage(1);}}>Show all guides</button>}</section> : data.records.map(g=><div key={g.id}><Guide guide={g}/>{management && <button onClick={()=>start("record",g)}>Manage guide</button>}</div>)}
    {data.total>20 && <nav className="help-controls" aria-label="Guide pages"><button disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button>Page {page} of {Math.ceil(data.total/20)}<button disabled={page*20>=data.total} onClick={()=>setPage(page+1)}>Next</button></nav>}
  </main>;
}
