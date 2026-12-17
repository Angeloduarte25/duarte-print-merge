"use strict";
const $=id=>document.getElementById(id);
const images=[];
const canvas=$("canvas");
const ctx=canvas.getContext("2d");
let loading=false;
const MAX_PIXELS=24000000, MAX_SIDE=10000;
const settings=["columns","width","gap","background","numbers","format","quality"];
function status(message){$("status").textContent=message;}
function openImage(file){
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(file), img=new Image();
  img.onload=()=>resolve({url,img,name:file.name});
  img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("Formato não suportado"));};
  img.src=url;
 });
}
async function addFiles(files){
 if(loading)return;
 loading=true; $("download").disabled=true;
 const chosen=Array.from(files);let failed=0;
 status("Carregando imagens…");
 for(const file of chosen){
  try{images.push(await openImage(file));}catch{failed++;}
 }
 loading=false;
 renderList();render();
 if(failed)status(failed+" imagem(ns) não puderam ser abertas.");
 $("files").value="";
}
function action(label,text,callback,disabled=false){
 const b=document.createElement("button");b.type="button";b.textContent=text;b.title=label;b.setAttribute("aria-label",label);b.disabled=disabled;b.onclick=callback;return b;
}
function move(i,d){if(i+d<0||i+d>=images.length)return;[images[i],images[i+d]]=[images[i+d],images[i]];renderList();render();}
function renderList(){
 const list=$("list");list.replaceChildren();$("count").textContent=images.length;$("clear").disabled=!images.length;
 images.forEach((item,i)=>{
  const row=document.createElement("div");row.className="file";
  const img=document.createElement("img");img.src=item.url;img.alt="";
  const name=document.createElement("div");name.className="filename";name.textContent=(i+1)+". "+item.name;name.title=item.name;
  const buttons=document.createElement("div");buttons.className="actions";
  buttons.append(action("Mover acima","↑",()=>move(i,-1),i===0),action("Mover abaixo","↓",()=>move(i,1),i===images.length-1),action("Remover imagem","×",()=>{URL.revokeObjectURL(item.url);images.splice(i,1);renderList();render();}));
  row.append(img,name,buttons);list.append(row);
 });
}
function layout(items,cols,width,gap,labels){
 const cell=Math.max(1,(width-gap*(cols+1))/cols);
 const cells=items.map(({img})=>({w:cell,h:Math.max(1,cell*img.naturalHeight/img.naturalWidth)}));
 const label=labels?Math.max(22,Math.round(cell*.034)):0;
 const rows=[];for(let i=0;i<cells.length;i+=cols)rows.push(Math.max(...cells.slice(i,i+cols).map(c=>c.h))+label);
 const height=Math.ceil(rows.reduce((a,b)=>a+b,0)+gap*(rows.length+1));
 return {cell,cells,rows,height,label};
}
function render(){
 $("qualityField").hidden=$("format").value!=="image/jpeg";$("qualityValue").textContent=$("quality").value+"%";
 const n=images.length;canvas.hidden=!n;$("empty").hidden=!!n;$("download").disabled=!n||loading;
 if(!n){$("dimensions").textContent="Adicione imagens para começar.";status("");return;}
 const cols=Math.min(n,Number($("columns").value));let gap=Number($("gap").value);
 const labels=$("numbers").checked,bg=$("background").value;
 const requested=$("width").value;
 const widest=Math.max(...images.map(x=>x.img.naturalWidth));
 let width=requested==="original"?widest*cols+gap*(cols+1):Number(requested);
 width=Math.min(width,MAX_SIDE);
 let l=layout(images,cols,width,gap,labels);
 const scale=Math.min(1,MAX_SIDE/l.height,Math.sqrt(MAX_PIXELS/(width*l.height)));
 let reduced=scale<1||requested==="original"&&width<widest*cols+gap*(cols+1);
 if(scale<1){width=Math.max(1,Math.floor(width*scale));gap=Math.max(0,Math.floor(gap*scale));l=layout(images,cols,width,gap,labels);}
 // Restrict extreme aspect ratios or unusually large image collections.
 const finalScale=Math.min(1,MAX_SIDE/l.height,Math.sqrt(MAX_PIXELS/(width*l.height)));
 canvas.width=Math.max(1,Math.floor(width*finalScale));canvas.height=Math.max(1,Math.floor(l.height*finalScale));
 ctx.setTransform(finalScale,0,0,finalScale,0,0);ctx.fillStyle=bg;ctx.fillRect(0,0,width,l.height);ctx.imageSmoothingQuality="high";
 let y=gap;
 for(let row=0;row<l.rows.length;row++){
  for(let col=0;col<cols;col++){
   const i=row*cols+col;if(i>=n)break;
   const x=gap+col*(l.cell+gap);const c=l.cells[i];
   if(labels){ctx.fillStyle=bg==="#111827"?"#fff":"#26324b";ctx.font="600 "+Math.max(12,Math.round(l.label*.67))+"px system-ui,sans-serif";ctx.textBaseline="middle";ctx.fillText("Print "+(i+1),x+2,y+l.label/2);}
   ctx.drawImage(images[i].img,x,y+l.label,c.w,c.h);
  }
  y+=l.rows[row]+gap;
 }
 $("dimensions").textContent=n+" imagem(ns) · "+cols+" coluna(s) · "+canvas.width+" × "+canvas.height+" px";
 status(reduced||finalScale<1?"Resolução ajustada para evitar uma imagem grande demais.":"Montagem pronta para baixar.");
}
$("files").addEventListener("change",e=>addFiles(e.target.files));
const drop=$("drop");
drop.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();$("files").click();}});
drop.addEventListener("dragover",e=>{e.preventDefault();drop.classList.add("drag");});
drop.addEventListener("dragleave",()=>drop.classList.remove("drag"));
drop.addEventListener("drop",e=>{e.preventDefault();drop.classList.remove("drag");addFiles(e.dataTransfer.files);});
$("clear").onclick=()=>{images.forEach(i=>URL.revokeObjectURL(i.url));images.length=0;renderList();render();};
settings.forEach(id=>$(id).addEventListener("input",render));
$("download").onclick=()=>{
 if(!images.length||loading)return;
 const type=$("format").value;
 canvas.toBlob(blob=>{
  if(!blob){status("Não foi possível exportar. Tente uma resolução menor.");return;}
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="duarte-print-merge."+(type==="image/png"?"png":"jpg");a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  status("Arquivo gerado: "+(blob.size/1048576).toFixed(2)+" MB.");
 },type,Number($("quality").value)/100);
};
renderList();render();

// Copia o BR Code sem alterar o conteúdo fornecido pelo beneficiário.
$("copy-pix").addEventListener("click",async()=>{
 const code=$("pix-code"),msg=$("pix-status");
 try{
  if(navigator.clipboard&&window.isSecureContext){
   await navigator.clipboard.writeText(code.value);
   msg.textContent="Código Pix copiado. Abra o aplicativo do seu banco.";
   return;
  }
 }catch{}
 code.focus();code.select();code.setSelectionRange(0,code.value.length);
 let copied=false;
 try{copied=document.execCommand("copy");}catch{}
 msg.textContent=copied?"Código Pix copiado. Abra o aplicativo do seu banco.":"Código selecionado. Pressione Ctrl+C ou use a opção Copiar.";
});
