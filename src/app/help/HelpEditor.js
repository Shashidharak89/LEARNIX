"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { XIcon, ImageIcon, UploadIcon, SearchIcon, ChevronDownIcon, CheckIcon } from "@animateicons/react/lucide";
import { uploadFileViaWebSocket } from "@/lib/websocketUploader";
import imageCompression from "browser-image-compression";
import { authFetch } from "@/lib/clientAuth";

export default function HelpEditor({draft,categories,category,close,done}) {
  const group=draft.kind==="category";
  const [form,setForm]=useState({categoryId:category || categories[0]?.id || "",name:"",route:"",title:"",steps:[],...draft});
  const [keywords,setKeywords]=useState((draft.keywords || []).join(", "));
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  function field(key,value){setForm(f=>({...f,[key]:value}));}
  function step(index,key,value){setForm(f=>({...f,steps:f.steps.map((s,i)=>i===index?{...s,[key]:value}:s)}));}
  const [progress,setProgress]=useState(null);
  const [draggingImage,setDraggingImage]=useState("");
  const [categoryOpen,setCategoryOpen]=useState(false);
  const [categorySearch,setCategorySearch]=useState("");
  const categoryPickerRef=useRef(null);
  const categoryTriggerRef=useRef(null);
  const categoryMenuRef=useRef(null);
  const [categoryMenuPosition,setCategoryMenuPosition]=useState(null);
  const filteredCategories=categories.filter((item)=>item.name.toLowerCase().includes(categorySearch.trim().toLowerCase()));
  useEffect(()=>{
    function closeOnOutside(event){if(!categoryPickerRef.current?.contains(event.target)&&!categoryMenuRef.current?.contains(event.target))setCategoryOpen(false);}
    function closeOnEscape(event){if(event.key==="Escape")setCategoryOpen(false);}
    document.addEventListener("mousedown",closeOnOutside);
    document.addEventListener("keydown",closeOnEscape);
    return ()=>{document.removeEventListener("mousedown",closeOnOutside);document.removeEventListener("keydown",closeOnEscape);};
  },[]);
  useEffect(()=>{
    if(!categoryOpen)return;
    function positionMenu(){
      const rect=categoryTriggerRef.current?.getBoundingClientRect();
      if(!rect)return;
      const availableBelow=window.innerHeight-rect.bottom-12;
      const availableAbove=rect.top-12;
      const openBelow=availableBelow>=availableAbove;
      const maxHeight=Math.max(120,Math.min(290,openBelow?availableBelow:availableAbove));
      const top=openBelow?rect.bottom+7:Math.max(12,rect.top-maxHeight-7);
      setCategoryMenuPosition({top,left:Math.max(12,Math.min(rect.left,window.innerWidth-rect.width-12)),width:rect.width,maxHeight});
    }
    positionMenu();
    window.addEventListener("resize",positionMenu);
    window.addEventListener("scroll",positionMenu,true);
    return ()=>{window.removeEventListener("resize",positionMenu);window.removeEventListener("scroll",positionMenu,true);};
  },[categoryOpen]);
  const originalImageIds = new Set([
    draft.descriptionImagePublicId,
    ...(draft.steps || []).flatMap((item) => [item.desktopPublicId, item.phonePublicId]),
  ].filter(Boolean));
  async function deleteUploadedImage(publicId) {
    if (!publicId || originalImageIds.has(publicId)) return;
    await authFetch("/api/admin/help/image", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ publicId }) });
  }
  async function upload(file,index,key){
    if(!file)return;
    const target = key === "descriptionImage" ? "description" : `${index}-${key}`;
    setBusy(true);setError("");setProgress({target,percent:0});
    try {
      const image=await imageCompression(file,{maxSizeMB:0.29,maxWidthOrHeight:1600,useWebWorker:true,initialQuality:0.82,fileType:"image/jpeg"});
      const result = await uploadFileViaWebSocket(new window.File([image],"screenshot.jpg",{type:"image/jpeg"}), {
        scope:"help", folder:"learnix/help", signatureUrl:"/api/admin/help/image",
        onProgress:({percent})=>setProgress({target,percent})
      });
      const oldImage = key === "descriptionImage" ? form.descriptionImagePublicId : form.steps[index]?.[`${key}PublicId`];
      if (key === "descriptionImage") {
        field("descriptionImage",result.file.url);
        field("descriptionImagePublicId",result.file.publicId);
      } else {
        step(index,key,result.file.url);
        step(index,`${key}PublicId`,result.file.publicId);
      }
      if (oldImage) await deleteUploadedImage(oldImage);
    }catch(e){setError(e.message);}finally{setBusy(false);setProgress(null);}
  }
  async function removeDescriptionImage(){
    const publicId=form.descriptionImagePublicId;
    field("descriptionImage","");
    field("descriptionImagePublicId","");
    if(publicId) await deleteUploadedImage(publicId);
  }
  async function removeImage(index,key){
    const publicId=form.steps[index]?.[`${key}PublicId`];
    step(index,key,"");
    step(index,`${key}PublicId`,"");
    if(publicId) await deleteUploadedImage(publicId);
  }
  async function save(method){
    setBusy(true);setError("");
    try {
      const res=await authFetch("/api/admin/help",{method,headers:{"Content-Type":"application/json"},body:JSON.stringify({...form,keywords:keywords.split(",")})});
      if(!res.ok)throw Error((await res.json()).error);
      done();
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <>
    <form className="help-widget help-body help-editor" onSubmit={e=>{e.preventDefault();save(draft.id?"PATCH":"POST");}}>
    <fieldset disabled={busy}><div className="help-editor-heading"><legend>{draft.id?"Edit":"Add"} {group?"category":"guide"}</legend><button type="button" className="help-picker-close" aria-label="Close editor" onClick={close}><XIcon size={16}/></button></div>
    {group ? <><label>Page name<input required value={form.name} onChange={e=>field("name",e.target.value)}/></label><label>Page route <span className="help-field-optional">Optional</span><input value={form.route} onChange={e=>field("route",e.target.value)} placeholder="/help/example"/></label><p className="help-form-hint">Use a route only when this category should match a page in Learnix.</p></> : <>
    <label>Title<input required value={form.title} onChange={e=>field("title",e.target.value)}/></label>
    <label>General description<textarea value={form.description || ""} onChange={e=>field("description",e.target.value)} placeholder="Optional guide overview (Markdown supported)"/></label>
    <div className="help-image-field"><span className="help-image-label">General description image <span className="help-field-optional">Optional</span></span><label className={`help-image-picker${draggingImage==="description"?" is-dragging":""}`} onDragOver={event=>{event.preventDefault();setDraggingImage("description");}} onDragLeave={()=>setDraggingImage("")} onDrop={event=>{event.preventDefault();setDraggingImage("");upload(event.dataTransfer.files?.[0],-1,"descriptionImage");}}><input type="file" accept="image/*" onChange={e=>{upload(e.target.files[0],-1,"descriptionImage");e.target.value="";}}/><span className="help-image-picker-icon"><ImageIcon size={21}/></span><span className="help-image-picker-copy"><strong>{form.descriptionImage?"Replace description image":"Choose a description image"}</strong><small><UploadIcon size={13}/> Drop an image here or browse files</small><small>Compressed before upload · JPG, PNG, WebP</small></span></label>{progress?.target==="description" && <div className="help-upload-progress"><div className="help-upload-progress-top"><span>{progress.percent===0?"Preparing compressed image…":"Uploading image…"}</span><strong>{progress.percent}%</strong></div><div className="help-upload-progress-track"><span style={{width:`${progress.percent}%`}}/></div></div>}{form.descriptionImage && <div className="help-image-preview"><img src={form.descriptionImage} alt="General description image preview"/><a href={form.descriptionImage} target="_blank" rel="noreferrer">Preview full image</a><button type="button" onClick={removeDescriptionImage}>Remove image</button></div>}</div>
    <div className="help-editor-category-field" ref={categoryPickerRef}><span className="help-image-label">Category</span><button ref={categoryTriggerRef} type="button" className={`help-editor-category-trigger${categoryOpen?" is-open":""}`} aria-haspopup="listbox" aria-expanded={categoryOpen} onClick={()=>{setCategoryOpen((open)=>!open);setCategorySearch("");}}><span>{categories.find((item)=>item.id===form.categoryId)?.name || "Choose a category"}</span><ChevronDownIcon size={16}/></button></div></>}
    <label>Keywords, separated by commas<input value={keywords} onChange={e=>setKeywords(e.target.value)}/></label>
    {!group && <>{(form.steps || []).map((s,i)=><fieldset key={i}><legend>Step {i+1}</legend>
    <label>Description <span className="help-field-optional">Optional</span><textarea value={s.description} onChange={e=>step(i,"description",e.target.value)}/></label>
    {["desktop","phone"].map(key=><div className="help-image-field" key={key}><span className="help-image-label">{key==="desktop"?"Desktop screenshot":"Phone screenshot"} <span className="help-field-optional">Optional</span></span><label className={`help-image-picker${draggingImage===`${i}-${key}`?" is-dragging":""}`} onDragOver={event=>{event.preventDefault();setDraggingImage(`${i}-${key}`);}} onDragLeave={()=>setDraggingImage("")} onDrop={event=>{event.preventDefault();setDraggingImage("");upload(event.dataTransfer.files?.[0],i,key);}}><input type="file" accept="image/*" onChange={e=>{upload(e.target.files[0],i,key);e.target.value="";}}/><span className="help-image-picker-icon"><ImageIcon size={21}/></span><span className="help-image-picker-copy"><strong>{s[key]?"Replace screenshot":"Choose a screenshot"}</strong><small><UploadIcon size={13}/> Drop an image here or browse files</small><small>Compressed before upload · JPG, PNG, WebP</small></span></label>{progress?.target===`${i}-${key}` && <div className="help-upload-progress"><div className="help-upload-progress-top"><span>{progress.percent===0?"Preparing compressed image…":"Uploading image…"}</span><strong>{progress.percent}%</strong></div><div className="help-upload-progress-track"><span style={{width:`${progress.percent}%`}}/></div></div>}{s[key] && <div className="help-image-preview"><img src={s[key]} alt={`${key} screenshot preview`}/><a href={s[key]} target="_blank" rel="noreferrer">Preview full image</a><button type="button" onClick={()=>removeImage(i,key)}>Remove image</button></div>}</div>)}
    {form.steps.length>1 && <button type="button" onClick={()=>field("steps",form.steps.filter((_,j)=>j!==i))}>Remove step</button>}</fieldset>)}
    <button type="button" onClick={()=>field("steps",[...form.steps,{description:""}])}>Add step</button></>}
    <div className="help-controls"><button type="button" onClick={close}>Cancel</button><button type="submit">Save</button></div></fieldset>
    {busy && progress === null && <p role="status">Saving…</p>}{error && <p role="alert">{error}</p>}</form>
    {categoryOpen && categoryMenuPosition && typeof document !== "undefined" && createPortal(
      <div ref={categoryMenuRef} className="help-editor-category-menu" style={categoryMenuPosition}>
        <div className="help-picker-search-wrap"><SearchIcon size={14} className="help-picker-search-icon"/><input autoFocus className="help-picker-search" type="search" placeholder="Search categories..." value={categorySearch} onChange={(event)=>setCategorySearch(event.target.value)} aria-label="Search categories"/></div>
        <div className="help-choices" role="listbox" aria-label="Categories">
          {filteredCategories.length===0 ? <p className="help-picker-empty">No categories match.</p> : filteredCategories.map((item)=><button type="button" role="option" aria-selected={form.categoryId===item.id} className={`help-choice-btn${form.categoryId===item.id?" is-selected":""}`} key={item.id} onClick={()=>{field("categoryId",item.id);setCategoryOpen(false);setCategorySearch("");}}><span className="help-choice-name">{item.name}</span>{form.categoryId===item.id&&<span className="help-choice-check"><CheckIcon size={14}/></span>}</button>)}
        </div>
      </div>, document.body
    )}
  </>;
}
