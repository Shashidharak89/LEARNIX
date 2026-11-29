"use client";
import { useRef } from "react";
import { CheckIcon, ListIcon, XIcon } from "@animateicons/react/lucide";

export default function CategoryPicker({categories,value,onChange}) {
  const dialog = useRef(null);
  const selected = new Set(value);
  function toggle(id) { const next=new Set(selected); next.has(id)?next.delete(id):next.add(id); onChange([...next]); }
  return <>
    <button className="help-filter-trigger" aria-haspopup="dialog" onClick={()=>dialog.current.showModal()}>
      <ListIcon size={18}/><span>Filter{value.length?` · ${value.length}`:""}</span>
    </button>
    <dialog className="help-picker" ref={dialog} aria-labelledby="help-filter-heading"
      onClick={e=>{if(e.target===dialog.current) dialog.current.close();}}>
      <div><header><h2 id="help-filter-heading">Filter by category</h2>
        <button aria-label="Close categories" onClick={()=>dialog.current.close()}><XIcon size={18}/></button></header>
        <div className="help-choices">{categories.map(c=><button type="button" key={c.id} aria-pressed={selected.has(c.id)} onClick={()=>toggle(c.id)}>
          {c.name}{selected.has(c.id) && <CheckIcon size={16}/>}
        </button>)}</div>
        <footer><button type="button" onClick={()=>onChange([])}>Clear</button><button type="button" className="help-filter-apply" onClick={()=>dialog.current.close()}>Show results</button></footer>
      </div>
    </dialog>
  </>;
}
