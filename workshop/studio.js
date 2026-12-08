const el = id => document.getElementById(id);
const examples = await fetch("./activities.json").then(r => r.json());
const drafts = new Map();
let selected, original, support = {}, requestCount = 0;
for (const entry of examples) el("unit").add(new Option(entry.label,entry.id));
// 실행 칸(파이썬)은 한 번 켜면 계속 둔다. 예제를 바꾸거나 다시 열어도 끄지 않고 숨기기만 한다.
let runner, runnerReady=false, pending;
function showEmpty(){
  el("output").querySelectorAll("p:not(.empty)").forEach(n=>n.remove());
  let p=el("output").querySelector("p.empty");
  if(!p){p=document.createElement("p");p.className="empty";el("output").prepend(p)}
  p.textContent="코드를 읽고 실행을 누르세요."; p.hidden=false;
  if(runner) runner.hidden=true;
}
async function load(id){
  const seq=++requestCount;
  if (selected && original !== undefined) drafts.set(selected.id,el("editor").value);
  const entry=examples.find(a=>a.id===id)||examples[0];
  selected=entry; original=undefined; el("run").disabled=true; el("unit").value=entry.id;
  const url=new URL(location.href);url.searchParams.set("unit",entry.id); history.replaceState(null,"",url);
  for(const key of ["title","situation","prompt","predict","change","check"]) el(key).textContent=entry[key];
  el("notice").textContent="";showEmpty();
  const response=await fetch("examples/"+entry.id+".py");
  if(!response.ok) throw new Error("예제 파일을 읽지 못했어요.");
  const source=await response.text();
  const companions = {};
  if (entry.id==="2"){
    for(const file of ["meals.py","학교목록.csv","중식19일.csv"]){
      const asset=await fetch("../src/"+file);
      if(!asset.ok) throw new Error("급식 조회 예제의 파일을 읽지 못했어요.");
      companions[file]=await asset.text();
    }
  }
  if(seq!==requestCount)return;
  el("first-publish").hidden = entry.id !== "1";
  support=companions; el("companions").hidden=entry.id!=="2"; original=source;el("editor").value=drafts.get(entry.id)??source;el("run").disabled=false;
}
const errors=err=>{el("notice").textContent=String(err.message||err)};
el("unit").onchange=()=>load(el("unit").value).catch(errors);
el("copy").onclick=async()=>{try{await navigator.clipboard.writeText(selected.prompt);el("notice").textContent="프롬프트를 복사했어요."}catch{window.getSelection().selectAllChildren(el("prompt"));el("notice").textContent="선택된 문장을 복사하세요."}};
el("reset").onclick=()=>{if(original===undefined)return;if(el("editor").value!==original&&!confirm("작성한 코드를 지우고 처음 예제를 다시 열까요?"))return;el("editor").value=original;showEmpty()};
el("save").onclick=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([el("editor").value],{type:"text/plain;charset=utf-8"}));a.download="app.py";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
window.addEventListener("message",e=>{
  if(!runner || e.source!==runner.contentWindow || e.origin!=="null") return;
  if(e.data==="ready"){runnerReady=true; if(pending){send(pending);pending=undefined} return}
  if(e.data?.failed){el("notice").textContent="실행 환경을 열지 못했어요. ‘처음부터 다시 실행’을 눌러 보세요."}
});
function send(job){runner.contentWindow.postMessage(job,"*")}
function makeRunner(){
  runner?.remove(); runnerReady=false;
  runner=document.createElement("iframe");runner.title="내 파이썬 실행 결과";runner.sandbox="allow-scripts allow-downloads";runner.src="runner.html";
  el("output").append(runner);
}
function run(fresh){
  if(!el("editor").value.trim()){el("notice").textContent="실행할 코드를 먼저 적어 주세요.";return}
  const job={code:el("editor").value,support};
  const first=!runner;
  if(fresh||!runner) makeRunner();
  el("output").querySelector("p.empty")?.setAttribute("hidden",""); runner.hidden=false;
  if(runnerReady) send(job); else pending=job;
  el("notice").textContent=(first||fresh)?"처음 한 번은 파이썬을 준비하느라 조금 걸려요. 다음부터는 바로 바뀌어요.":"코드를 바꾼 뒤 다시 실행할 수 있어요.";
}
el("run").onclick=()=>run(false);
el("restart").onclick=()=>run(true);
await load(new URL(location.href).searchParams.get("unit")||"1").catch(errors);
