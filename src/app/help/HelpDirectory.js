"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { FiBookOpen, FiChevronDown, FiSearch } from "react-icons/fi";
import "./directory.css";
const Editor = dynamic(()=>import("./HelpEditor"));

function Guide({guide}) {
  const [open,setOpen] = useState(false);
  const [limit,setLimit] = useState(1);
  const sections = guide.steps.flatMap((step,index)=>{
    const parts = step.description.match(/[\s\S]{1,850}(?:\s|$)|[\s\S]{1,850}/g) || [""];
    return parts.map((text,i)=>({text,index,first:i===0,step}));
  });
  return <article className="help-widget"><button className="help-toggle" aria-expanded={open} onClick={()=>{setOpen(!open);setLimit(1);}}>{guide.title}<FiChevronDown /></button>
    {open && <div className="help-body">{sections.slice(0,limit).map(({text,index,first,step},i)=><div key={i}>
      {first && <strong>Step {index+1}</strong>}{text && <p>{text}</p>}
      {first && (step.phone || step.desktop) && <picture>{step.phone && <source media="(width < 500px)" srcSet={step.phone}/>}<img loading="lazy" src={step.desktop || step.phone} alt={guide.title+" — step "+(index+1)}/></picture>}
    </div>)}{limit<sections.length && <button onClick={()=>setLimit(limit+1)}>Read more</button>}</div>}
  </article>;
}

export default function HelpDirectory({management=false}) {
  const [search,setSearch]=useState(""), [category,setCategory]=useState(""), [page,setPage]=useState(1);
  const [data,setData]=useState({categories:[],records:[],total:0}), [busy,setBusy]=useState(true), [error,setError]=useState("");
  const [revision,refresh]=useState(0), [draft,edit]=useState(null);
  useEffect(()=>{
    const controller = new window.AbortController();
    setBusy(true); setError("");
    const timer=setTimeout(async()=>{
      try {
        const params=new window.URLSearchParams({page:String(page),size:"20",search});
        if(category) params.set("category",category);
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
  return <main className="help-shell"><header className="help-widget help-header"><FiBookOpen/><h1>{management?"Help management":"Help"}</h1>
    <label className="help-search"><FiSearch/><input aria-label="Search help" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}} placeholder="Search guides, pages or keywords"/></label></header>
    <div className="help-controls"><label>Category <select value={category} onChange={e=>{setCategory(e.target.value);setPage(1);}}><option value="">All categories</option>{data.categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    {management && <><button onClick={()=>start("record")}>Add guide</button><button onClick={()=>start("category")}>Add category</button>{category && <button onClick={()=>start("category",data.categories.find(c=>c.id===category))}>Manage category</button>}</>}</div>
    {management && draft && <Editor key={draft.kind+(draft.id || "new")} draft={draft} categories={data.categories} category={category} close={()=>edit(null)} done={()=>{edit(null);setCategory("");refresh(v=>v+1);}}/>}
    {busy ? <p role="status">Loading guides…</p> : error ? <p role="alert">{error} <button onClick={()=>refresh(v=>v+1)}>Retry</button></p> : !data.total ? <p className="help-widget help-body">{search || category?"No matching guides.":"No help guides have been published yet."}</p> : data.records.map(g=><div key={g.id}><Guide guide={g}/>{management && <button onClick={()=>start("record",g)}>Manage guide</button>}</div>)}
    {data.total>20 && <nav className="help-controls" aria-label="Guide pages"><button disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button>Page {page} of {Math.ceil(data.total/20)}<button disabled={page*20>=data.total} onClick={()=>setPage(page+1)}>Next</button></nav>}
  </main>;
}
