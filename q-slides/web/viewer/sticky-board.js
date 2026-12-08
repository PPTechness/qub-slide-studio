/* The viewer mounts this first-party activity directly. Pasted HTML and other websites stay in their isolated frames. */
(()=>{
'use strict';
function valid(board){
  return board?.version===1 && ['Wall','Columns'].includes(board.layout) &&
    Array.isArray(board.notes) && board.notes.length<=250 &&
    board.notes.every(n=>n && typeof n.text==='string' && n.text.trim().length>0 &&
      n.text.length<=1800 && Number.isInteger(n.topic) && n.topic>=0 && n.topic<3);
}
function mount(host,initial,onChange){
const root=host.attachShadow({mode:'open'});
root.innerHTML=`<style>
*{box-sizing:border-box}[hidden]{display:none!important}
:host{display:block;overflow:auto;color-scheme:light;font:16px/1.45 "Segoe UI",system-ui,sans-serif;color:#192340;background:#fff}
.surface{margin:0;padding:clamp(.6rem,2vw,1.6rem)}
header,form footer,.toolbar{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap}
header{justify-content:space-between;padding-bottom:.85rem;border-bottom:2px solid;border-image:linear-gradient(90deg,#ff9748,#f43fa9,#7153fa,#19ccff,#a9ed62) 1}
h1,h2,p{margin:0}h1{font-size:clamp(1.2rem,3vw,1.8rem);letter-spacing:-.04em}h2{font-size:1rem}
button,select,textarea{font:inherit;color:inherit}button,select{cursor:pointer;background:#fff;border:1px solid #9da6b9;border-radius:.55rem;padding:.42em .7em}
.primary{background:#27294d;color:white;border-color:#27294d;font-weight:650}
:focus-visible{outline:3px solid #444bb9;outline-offset:2px}
#board{margin-top:.9rem}.wall,.stack{display:grid;gap:.75rem;align-content:start;align-items:start}.wall{grid-template-columns:repeat(auto-fill,minmax(min(100%,12rem),1fr))}
.columns{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.75rem}.column{background:#f6f7fa;border-radius:.65rem;padding:.65rem;min-height:7rem}.column h2{padding-bottom:.6rem}
.note{display:block;width:100%;text-align:start;padding:.85rem;border:1px solid #e1c873;border-radius:.4rem;background:#fff1b5;white-space:pre-wrap;overflow-wrap:anywhere;min-height:4.4rem;box-shadow:0 2px 4px #1923400c}
.note[data-topic="1"]{background:#eae3fc;border-color:#d1c4eb}.note[data-topic="2"]{background:#dcf1e6;border-color:#bcdaca}
#empty{margin:1.25rem 0;color:#505d71}
#editor{margin:.8rem auto;border:1px solid #b1b8c7;width:min(26rem,calc(100% - 1rem));max-height:calc(100dvh - 1rem);padding:.9rem;border:1px solid #b1b8c7;border-radius:.75rem;color:inherit}dialog::backdrop{background:#19234038}
form{display:flex;flex-direction:column;gap:.65rem;max-height:calc(100dvh - 3rem)}.fields{overflow:auto;padding:.2rem;display:grid;gap:.5rem}textarea{width:100%;min-height:3rem;height:clamp(3rem,18vh,8rem);resize:vertical;padding:.5rem}.fields label{font-weight:600}.fields select{width:100%}
@media(max-width:27rem){.columns{grid-template-columns:1fr}.column{min-height:3rem}}

#board-status,#transfer,#transfer-status{font-size:.9rem;color:#4d5c70;margin:.65rem 0}
#board-status:empty,#transfer-status:empty{display:none}
summary{cursor:pointer;font-weight:600}#transfer textarea{height:4.5rem;display:block;margin:.4rem 0}
#recovery{margin:.4rem 0}
</style><div class="surface">
<header><h1>Sticky notes</h1><div class="toolbar"><label for="layout">Layout</label><select id="layout"><option>Wall</option><option>Columns</option></select><button class="primary" id="add">+ Add note</button></div></header>
<main><p id="empty">Add the first note to your board.</p><div id="board"></div></main><p id="board-status" role="status" aria-live="polite"></p>
<div id="recovery" hidden><button type="button" id="retry">Retry save</button></div>
<details id="transfer"><summary>Board copy</summary><p>Copy these notes before leaving a read-only show, or paste a board copy to restore it on this slide.</p>
<label for="board-code">Board copy text</label><textarea id="board-code" spellcheck="false"></textarea>
<div class="toolbar"><button type="button" id="copy">Copy this board</button><button type="button" id="restore">Use pasted board</button></div>
<p id="transfer-status" role="status"></p></details>
<section hidden id="editor" aria-labelledby="heading"><form><h2 id="heading">Add note</h2><div class="fields"><label for="text">Note</label><textarea id="text" required maxlength="1800"></textarea><div id="topicField"><label for="topic">Column</label><select id="topic"><option>Ideas</option><option>Questions</option><option>Actions</option></select></div></div><footer><button class="primary" type="submit">Save note</button><button id="cancel" type="button">Cancel</button></footer></form></section>
</div>`;

const byId=id=>root.getElementById(id);
const board=byId('board'), layout=byId('layout'), editor=byId('editor'), input=byId('text'), topic=byId('topic');
const notes=[];
function snapshot(){return {version:1,layout:layout.value,notes:notes.map(({text,topic})=>({text,topic}))};}
function load(state){
  notes.splice(0,notes.length,...state.notes);
  layout.value=state.layout;
  render();
}
let editing=-1;
function render(){
  const columns=layout.value==='Columns';
  board.className=columns?'columns':'wall';
  board.replaceChildren();
  const lists=Array.from(topic.options, option=>{
    if(!columns)return board;
    const group=document.createElement('section'),title=document.createElement('h2'),stack=document.createElement('div');
    group.className='column';stack.className='stack';title.textContent=option.text;
    group.append(title,stack);board.append(group);return stack;
  });
  notes.forEach((note,index)=>{
    const card=document.createElement('button');card.type='button';card.className='note';card.dataset.topic=note.topic;card.id='note-'+index;
    card.textContent=note.text;card.title='Edit note';card.addEventListener('click',()=>compose(index));
    lists[note.topic].append(card);
  });
  byId('empty').hidden=notes.length>0;
}
function compose(index){
  editing=index;input.value=notes[index]?.text||'';input.setCustomValidity('');
  topic.selectedIndex=notes[index]?.topic??0;
  byId('topicField').hidden=layout.value==='Wall';
  byId('heading').textContent=index<0?'Add note':'Edit note';
  root.querySelector("main").hidden=true;byId("add").disabled=true;layout.disabled=true;editor.hidden=false;input.focus();
}
input.addEventListener('input',()=>input.setCustomValidity(''));
editor.querySelector('form').addEventListener('submit',event=>{
  event.preventDefault();
  const text=input.value.trim();
  if(!text){input.setCustomValidity('Enter a note.');input.reportValidity();return}
  const index=editing<0?notes.length:editing;
  const proposed=snapshot();
  proposed.notes[index]={text,topic:topic.selectedIndex};
  if(!valid(proposed)){input.setCustomValidity('The board is full. Shorten a note or start another slide.');input.reportValidity();return;}
  notes[index]=proposed.notes[index];
  changed();
  closeEditor();render();byId('note-'+index).focus();
});
function closeEditor(){editor.hidden=true;root.querySelector('main').hidden=false;layout.disabled=false;byId('add').disabled=false;(byId('note-'+editing)||byId('add')).focus()}
byId('cancel').addEventListener('click',closeEditor);
editor.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();closeEditor()}});
byId('add').addEventListener('click',()=>compose(-1));
layout.addEventListener('change',()=>{render();changed();});

function message(text,failed=false){
  byId('board-status').textContent=text;
  byId('recovery').hidden=!failed;
}
function changed(){
  if(onChange) onChange(snapshot());
  else message('Preview only. Use Board copy to keep these notes.');
}
const copyText=byId('board-code'), transfer=byId('transfer'), feedback=byId('transfer-status');
transfer.querySelector('summary').addEventListener('click',()=>{
  if(!transfer.open){copyText.value=JSON.stringify(snapshot());feedback.textContent='';}
});
byId('copy').addEventListener('click',async()=>{
  copyText.value=JSON.stringify(snapshot());
  try{await navigator.clipboard.writeText(copyText.value);feedback.textContent='Board copied.';}
  catch{copyText.focus();copyText.select();feedback.textContent='Press Command+C on Mac or Ctrl+C on Windows to copy the selected board.';}
});
byId('restore').addEventListener('click',()=>{
  let parsed;
  try{parsed=JSON.parse(copyText.value);}catch{}
  if(!valid(parsed)){feedback.textContent='Paste the complete text from Board copy and try again.';return;}
  load(parsed);changed();transfer.open=false;byId('add').focus();
});
byId('retry').addEventListener('click',()=>onChange?.(snapshot()));
load(valid(initial)?initial:{version:1,layout:'Wall',notes:[]});
return {message,load,reset(){closeEditor();load({version:1,layout:'Wall',notes:[]});changed();}};
}
globalThis.StickyBoard=Object.freeze({mount,valid});
})();
