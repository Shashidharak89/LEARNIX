"use client";
import { useRef } from "react";
import { CheckIcon, ChevronDownIcon, XIcon } from "@animateicons/react/lucide";

export default function CategoryPicker({categories,value,onChange}) {
  const dialog = useRef(null);
  const choices = [{id:"",name:"All categories"},...categories];
  function select(id) {
    onChange(id);
    dialog.current.close();
  }
  return <>
    <button aria-haspopup="dialog" onClick={()=>dialog.current.showModal()}>
      {choices.find(c=>c.id===value)?.name || "All categories"} <ChevronDownIcon size={16}/>
    </button>
    <dialog className="help-picker" ref={dialog} aria-labelledby="help-filter-heading"
      onClick={e=>{if(e.target===dialog.current) dialog.current.close();}}>
      <div><header><h2 id="help-filter-heading">Filter by category</h2>
        <button aria-label="Close categories" onClick={()=>dialog.current.close()}><XIcon size={18}/></button></header>
        <div className="help-choices">{choices.map(c=><button key={c.id} aria-pressed={value===c.id} onClick={()=>select(c.id)}>
          {c.name}{value===c.id && <CheckIcon size={16}/>}
        </button>)}</div>
      </div>
    </dialog>
  </>;
}
