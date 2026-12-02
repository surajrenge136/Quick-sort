const $=s=>document.querySelector(s);
const state={array:[],steps:[],index:0,timer:null,speed:1,comparisons:0,swaps:0,calls:0,sound:true,audio:null};

function initAudio(){
  try{
    if(!state.audio){
      const AC=window.AudioContext||window.webkitAudioContext;
      if(!AC) return false;
      state.audio=new AC();
    }
    if(state.audio.state==='suspended') state.audio.resume();
    return true;
  }catch(e){ return false; }
}
function beep(type){
  if(!state.sound || !initAudio()) return;
  const ctx=state.audio;
  const now=ctx.currentTime;
  const osc=ctx.createOscillator();
  const gain=ctx.createGain();
  const settings={
    compare:[520,0.06,'sine'],swap:[180,0.10,'square'],pivot:[720,0.09,'triangle'],
    fixed:[880,0.10,'sine'],call:[420,0.05,'sine'],done:[1040,0.16,'sine'],start:[360,0.06,'sine']
  }[type]||[500,0.05,'sine'];
  osc.type=settings[2];
  osc.frequency.setValueAtTime(settings[0],now);
  osc.frequency.exponentialRampToValueAtTime(settings[0]*1.02,now+settings[1]);
  gain.gain.setValueAtTime(0.0001,now);
  gain.gain.exponentialRampToValueAtTime(0.07,now+0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001,now+settings[1]);
  osc.connect(gain);gain.connect(ctx.destination);
  osc.start(now);osc.stop(now+settings[1]+0.02);
}
function soundTest(){
  if(!initAudio()) return;
  beep('start');
}

function parseArray(){
  const a=$("#arrayInput").value.split(/[,\s]+/).map(Number).filter(Number.isFinite);
  if(!a.length) throw Error("Enter at least one number.");
  if(a.length>18) throw Error("Use 18 or fewer values for a clear classroom visualization.");
  return a;
}
function snapshot(type,message,meta={}){ state.steps.push({type,message,arr:[...state.array],...meta,comparisons:state.comparisons,swaps:state.swaps,calls:state.calls});}
function buildSteps(){
  state.steps=[];state.comparisons=0;state.swaps=0;state.calls=0;
  const a=[...state.array];
  state.array=a;
  const fixed=[];
  const mark=(type,message,meta={})=>snapshot(type,message,{...meta,fixed:[...fixed]});
  function swap(i,j){[a[i],a[j]]=[a[j],a[i]];state.array=a}
  function partition(low,high){
    const pivot=a[high];
    mark("pivot",`Pivot selected: ${pivot}. The last value of the current range is used as the pivot.`,{pivot:high,low,high,line:2});
    let i=low-1;
    for(let j=low;j<high;j++){
      state.comparisons++;
      mark("compare",`Compare ${a[j]} with pivot ${pivot}. ${a[j]<=pivot?`${a[j]} ≤ ${pivot}, so it belongs in the left/equal partition.`:`${a[j]} > ${pivot}, so it stays in the right partition.`}`,{pivot:high,current:j,low,high,line:5});
      if(a[j]<=pivot){
        i++;
        if(i!==j){
          state.swaps++;
          mark("swap",`Swap ${a[i]} and ${a[j]} to expand the left/equal partition.`,{pivot:high,current:j,swap:[i,j],low,high,line:7});
          swap(i,j);
        }
      }
    }
    state.swaps++;
    mark("swap",`Place pivot ${pivot} at index ${i+1}. The pivot is now in its final position.`,{pivot:high,current:i+1,swap:[i+1,high],low,high,line:10});
    swap(i+1,high);
    fixed.push(i+1);
    mark("fixed",`Pivot ${a[i+1]} is fixed at index ${i+1}. Quick Sort now works on the two smaller ranges.`,{pivot:i+1,low,high,line:11});
    return i+1;
  }
  function quick(low,high){
    state.calls++;
    mark("call",`Recursive call for range [${low} … ${high}].`,{low,high,line:13});
    if(low<high){
      const p=partition(low,high);
      quick(low,p-1);quick(p+1,high);
    }else if(low===high){
      fixed.push(low);
      mark("fixed",`Range [${low} … ${high}] contains one element, so it is already fixed.`,{pivot:low,low,high,line:13});
    }
  }
  mark("start","Initial array loaded. Quick Sort will choose a pivot, partition the range, and recurse.",{low:0,high:a.length-1,line:1});
  quick(0,a.length-1);
  mark("done","Sorting complete. Every pivot is in its final position and the array is sorted.",{low:0,high:a.length-1,line:14,done:true,fixed:[...Array(a.length).keys()]});
  state.array=a;
}
function title(type){return ({start:"Initial Array Loaded",pivot:"Pivot Selected",compare:"Comparing",swap:"Swapping",fixed:"Pivot Fixed",call:"Recursive Call",done:"Quick Sort Complete"})[type]||"Quick Sort";}
function render(playSound=false){
  const s=state.steps[state.index];if(!s)return;
  if(playSound) beep(s.type);
  $("#stageTitle").textContent=title(s.type);$("#callout").textContent=s.message.split(".")[0];
  $("#stepBadge").textContent=`Step ${state.index+1} / ${state.steps.length}`;
  $("#passBadge").textContent=s.low!==undefined?`Range [${s.low} … ${s.high}]`:"Partition 0";
  $("#message").innerHTML=s.message;
  $("#lowMetric").textContent=s.low??"—";$("#highMetric").textContent=s.high??"—";
  $("#comparisonMetric").textContent=s.comparisons;$("#swapMetric").textContent=s.swaps;$("#callMetric").textContent=s.calls;
  $("#timeline").max=Math.max(0,state.steps.length-1);$("#timeline").value=state.index;
  const max=Math.max(...s.arr,1),bars=$("#bars");bars.innerHTML="";
  s.arr.forEach((v,i)=>{
    const w=document.createElement("div");w.className="bar-wrap";
    const b=document.createElement("div");b.className="bar";b.dataset.index=i;b.textContent=v;b.style.height=`${Math.max(30,(v/max)*280)}px`;
    if(s.fixed?.includes(i))b.classList.add("fixed");
    if(s.pivot===i)b.classList.add("pivot");
    if(s.current===i)b.classList.add("compare");
    if(s.swap?.includes(i))b.classList.add("swap");
    w.appendChild(b);bars.appendChild(w);
  });
  $("#pivotValue").textContent=s.pivot!==undefined?s.arr[s.pivot]:"—";
  const lo=s.low??0,hi=s.high??s.arr.length-1,p=s.pivot;
  if(p!==undefined){
    $("#leftValues").textContent=s.arr.slice(lo,p).filter(x=>x<=s.arr[p]).join(", ")||"—";
    $("#rightValues").textContent=s.arr.slice(p+1,hi+1).filter(x=>x>s.arr[p]).join(", ")||"—";
  }else{$("#leftValues").textContent="—";$("#rightValues").textContent="—"}
  $("#rangeLabel").textContent=`[ ${lo} … ${hi} ]`;
  document.querySelectorAll("#code span").forEach(x=>x.classList.toggle("active",Number(x.dataset.line)===s.line));
  renderTree();
}
function renderTree(){
  const t=$("#tree");t.innerHTML="";
  if(!state.steps.length){t.innerHTML='<div class="tree-empty">Run the visualization to see recursive ranges.</div>';return}
  const nodes=[];const seen=new Set();
  state.steps.forEach(s=>{if(s.low!==undefined&&s.high!==undefined&&s.low<=s.high){const k=`${s.low}-${s.high}`;if(!seen.has(k)){seen.add(k);nodes.push({label:`${s.low}…${s.high}`,pivot:s.pivot!==undefined?s.arr[s.pivot]:"?"})}}});
  nodes.slice(0,8).forEach((n,i)=>{const el=document.createElement("div");el.className="node";el.innerHTML=`[${n.label}]<small>pivot ${n.pivot}</small>`;t.appendChild(el);if(i<nodes.slice(0,8).length-1){const l=document.createElement("div");l.className="tree-line";t.appendChild(l)}});
}
function start(){
  try{state.array=parseArray();buildSteps();state.index=0;stop();render()}catch(e){alert(e.message)}
}
function next(){initAudio();if(!state.steps.length)start();else if(state.index<state.steps.length-1){state.index++;render(true)}else stop()}
function prev(){initAudio();stop();if(state.index>0){state.index--;render(true)}}
function stop(){$("#playBtn").textContent="▶ Play";if(state.timer)clearInterval(state.timer);state.timer=null}
function play(){
  if(state.sound) initAudio();
  if(!state.steps.length){start(); if(state.sound) beep('start');}
  if(state.timer){stop();return}
  $("#playBtn").textContent="⏸ Pause";state.timer=setInterval(()=>{if(state.index>=state.steps.length-1){stop();return}state.index++;render(true)},Math.max(160,900/state.speed))
}
function preset(type){
  const base=type==="default"?[63,43,83,63,77,30,42]:type==="sorted"?[12,23,31,42,55,68,79]:type==="reverse"?[92,76,63,51,38,24,11]:Array.from({length:7},()=>Math.floor(Math.random()*90)+10);
  $("#arrayInput").value=base.join(", ");start()
}
$("#applyBtn").onclick=start;$("#defaultBtn").onclick=()=>preset("default");$("#sortedBtn").onclick=()=>preset("sorted");$("#reverseBtn").onclick=()=>preset("reverse");$("#randomBtn").onclick=()=>preset("random");
$("#nextBtn").onclick=next;$("#prevBtn").onclick=prev;$("#playBtn").onclick=play;$("#resetBtn").onclick=()=>{stop();state.index=0;state.steps=[];state.comparisons=state.swaps=state.calls=0;render()};
$("#timeline").oninput=e=>{stop();state.index=Number(e.target.value);render()};
$("#speed").oninput=e=>{$("#speedValue").textContent=`${e.target.value}×`;state.speed=Number(e.target.value)};
$("#themeBtn").onclick=()=>{document.body.classList.toggle("dark");$("#themeBtn").textContent=document.body.classList.contains("dark")?"☀":"☾"};
$("#soundBtn").onclick=()=>{
  state.sound=!state.sound;
  $("#soundBtn").textContent=state.sound?"🔊 Sound: ON":"🔇 Sound: OFF";
  if(state.sound) soundTest();
};
$("#copyBtn").onclick=async()=>{const code=`int partition(int a[], int low, int high) {
    int pivot = a[high];
    int i = low - 1;
    for (int j = low; j < high; j++) {
        if (a[j] <= pivot) {
            i++;
            swap(a[i], a[j]);
        }
    }
    swap(a[i + 1], a[high]);
    return i + 1;
}

void quickSort(int a[], int low, int high) {
    if (low < high) {
        int p = partition(a, low, high);
        quickSort(a, low, p - 1);
        quickSort(a, p + 1, high);
    }
}`;
  try{await navigator.clipboard.writeText(code);$("#copyBtn").textContent="✓ Copied";setTimeout(()=>$("#copyBtn").textContent="📋 Copy C++",1200)}catch{alert("Copy is not available in this browser.")}};
start();
