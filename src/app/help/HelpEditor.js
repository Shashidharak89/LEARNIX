"use client";
import { useState } from "react";
import { XIcon } from "@animateicons/react/lucide";
import { uploadFileViaWebSocket } from "@/lib/websocketUploader";
import imageCompression from "browser-image-compression";
import { authFetch } from "@/lib/clientAuth";

export default function HelpEditor({draft,categories,category,close,done}) {
  const group=draft.kind==="category";
  const [form,setForm]=useState({categoryId:category || categories[0]?.id || "",name:"",route:"",title:"",steps:[{description:""}],...draft});
  const [keywords,setKeywords]=useState((draft.keywords || []).join(", "));
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  function field(key,value){setForm(f=>({...f,[key]:value}));}
  function step(index,key,value){setForm(f=>({...f,steps:f.steps.map((s,i)=>i===index?{...s,[key]:value}:s)}));}
  const [progress,setProgress]=useState(null);
  async function upload(file,index,key){
    if(!file)return;
    setBusy(true);setError("");
    try {
      const image=await imageCompression(file,{maxSizeMB:0.29,maxWidthOrHeight:1600,useWebWorker:true,initialQuality:0.82,fileType:"image/jpeg"});
      setProgress(0);
      const result = await uploadFileViaWebSocket(new window.File([image],"screenshot.jpg",{type:"image/jpeg"}), {
        scope:"help", folder:"learnix/help", signatureUrl:"/api/admin/help/image",
        onProgress:({percent})=>setProgress(percent)
      });
      step(index,key,result.file.url);
    }catch(e){setError(e.message);}finally{setBusy(false);setProgress(null);}
  }
  async function save(method){
    setBusy(true);setError("");
    try {
      const res=await authFetch("/api/admin/help",{method,headers:{"Content-Type":"application/json"},body:JSON.stringify({...form,keywords:keywords.split(",")})});
      if(!res.ok)throw Error((await res.json()).error);
      done();
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <form className="help-widget help-body help-editor" onSubmit={e=>{e.preventDefault();save(draft.id?"PATCH":"POST");}}>
    <fieldset disabled={busy}><div className="help-editor-heading"><legend>{draft.id?"Edit":"Add"} {group?"category":"guide"}</legend><button type="button" className="help-picker-close" aria-label="Close editor" onClick={close}><XIcon size={16}/></button></div>
    {group ? <><label>Page name<input required value={form.name} onChange={e=>field("name",e.target.value)}/></label><label>Page route <span className="help-field-optional">Optional</span><input value={form.route} onChange={e=>field("route",e.target.value)} placeholder="/help/example"/></label><p className="help-form-hint">Use a route only when this category should match a page in Learnix.</p></> : <>
    <label>Title<input required value={form.title} onChange={e=>field("title",e.target.value)}/></label>
    <label>General description<textarea value={form.description || ""} onChange={e=>field("description",e.target.value)} placeholder="Optional guide overview (Markdown supported)"/></label>
    <label>Category<select required value={form.categoryId} onChange={e=>field("categoryId",e.target.value)}>{categories.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label></>}
    <label>Keywords, separated by commas<input value={keywords} onChange={e=>setKeywords(e.target.value)}/></label>
    {!group && <>{(form.steps || []).map((s,i)=><fieldset key={i}><legend>Step {i+1}</legend>
    <label>Description<textarea value={s.description} onChange={e=>step(i,"description",e.target.value)}/></label>
    {["desktop","phone"].map(key=><div key={key}><label>{key==="desktop"?"Desktop":"Phone"} screenshot<input type="file" accept="image/*" onChange={e=>{upload(e.target.files[0],i,key);e.target.value="";}}/></label>{s[key] && <><img src={s[key]} alt={key+" screenshot"}/><button type="button" onClick={()=>step(i,key,"")}>Remove screenshot</button></>}</div>)}
    {form.steps.length>1 && <button type="button" onClick={()=>field("steps",form.steps.filter((_,j)=>j!==i))}>Remove step</button>}</fieldset>)}
    <button type="button" onClick={()=>field("steps",[...form.steps,{description:""}])}>Add step</button></>}
    <div className="help-controls"><button type="button" onClick={close}>Cancel</button><button type="submit">Save</button></div></fieldset>
    {progress !== null && <progress aria-label="Screenshot upload" max="100" value={progress}/>}
    {busy && <p role="status">Saving…</p>}{error && <p role="alert">{error}</p>}</form>;
}
