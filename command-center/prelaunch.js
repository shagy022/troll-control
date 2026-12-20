(()=>{
  "use strict";
  const by=id=>document.getElementById(id);
  const KEY="proLinePrelaunchRecordsV1";
  const VERSION="2026-12-20 / 1";
  const areaLabels={ga:"Georgia + USCG",fl:"Florida + USCG",both:"Georgia + Florida + USCG"};
  const statusLabels={ok:"Verified",issue:"Issue",na:"Not applicable"};
  const note="Personal, self-reported checklist. Not an official inspection or proof of compliance.";
  const common=[
    ["registration","Registration and vessel markings","Current registration or applicable documentation is aboard. Confirm required numbers and decals are displayed.","USCG / GA / FL"],
    ["pfd","Wearable life jackets","One serviceable, correctly sized USCG-approved wearable for each person. Check that everyone can reach theirs and knows how to put it on.","USCG / GA / FL"],
    ["throwable","Throwable flotation","A USCG-approved throwable device is available immediately, not buried in storage.","USCG / GA / FL"],
    ["extinguisher","Fire extinguisher","Confirm the required marine-rated extinguisher is mounted or accessible and serviceable. Check gauge/indicator, corrosion, and replacement date as applicable.","USCG / GA / FL"],
    ["signals","Day and night distress signals","Confirm approved signals for your route, including day and night coverage on covered coastal waters. Check dates on any pyrotechnics.","USCG / GA / FL · Route dependent",true],
    ["sound","Sound signal","Test the horn or confirm another effective sound signaling device is within reach.","USCG / GA / FL"],
    ["lights","Navigation and anchor lights","Test the required lights. Know which to display at night and in restricted visibility.","USCG / GA / FL"],
    ["cutoff","Engine cutoff and link","Confirm any installed cutoff and its lanyard or fob are operable. Know when the federal rule requires wearing the link.","USCG · Where applicable",true],
    ["vent","Fuel-compartment ventilation","Look for leaks or fuel odor and confirm required ventilation is unobstructed; verify a blower if the boat has one. Resolve any fuel odor before starting.","USCG / GA / FL · Equipment dependent",true],
    ["flame","Backfire flame protection","Verify required protection on applicable non-outboard gasoline engines.","USCG / GA / FL · Not for outboards",true]
  ];
  const stateChecks={
    ga:[
      ["ga-pfd","Georgia child life jackets","Under 13: verify a properly fitted jacket is worn underway, except in a fully enclosed, roofed cabin.","Georgia DNR",true],
      ["ga-id","Georgia operator eligibility","Verify operator age and any required course and proof. Georgia’s general training cutoff applies to motorized-vessel operators born on or after Jan 1, 1998.","Georgia DNR",true]
    ],
    fl:[
      ["fl-pfd","Florida child life jackets","On vessels under 26 ft, verify children under 6 wear a correctly fitted approved jacket while underway.","Florida FWC",true],
      ["fl-id","Florida operator credentials","If born on or after Jan 1, 1988 and operating 10 hp or more, confirm photo ID and accepted boating education proof onboard, or verify a lawful exception.","Florida FWC",true]
    ]
  };
  const practical=[
    ["weather","Weather, route and local restrictions","Review marine weather, radar, tides or current as applicable, and route-specific speed zones, hazards and closures.","Prelaunch practice"],
    ["plug","Drain plug and bilge","Install the drain plug before launch; check bilge pump operation and backup dewatering.","Prelaunch practice"],
    ["helm","Steering, fuel and electrical","Check steering and throttle movement, fuel and reserve, battery power, and engine alarms or gauges as equipped.","Prelaunch practice"],
    ["gear","Anchor, communications and float plan","Stow anchor and line, first aid, and a means to call for help. Leave a trip plan and return time with someone ashore.","Prelaunch practice"]
  ];
  let answers={},record=null,logBack="prelaunch";
  const area=()=>Object.hasOwn(areaLabels,by("preJurisdiction").value)?by("preJurisdiction").value:"ga";
  const make=(tag,txt)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;return n;};
  const dateLabel=s=>new Date(s).toLocaleString(undefined,{year:"numeric",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
  function readLog(){
    const raw=localStorage.getItem(KEY);
    if(raw==null)return [];
    const list=JSON.parse(raw);
    if(!Array.isArray(list))throw new Error("Invalid log");
    return list;
  }
  function sections(){return [
    ["Core safety equipment",common],
    ["State-specific checks",area()==="both"?[...stateChecks.ga,...stateChecks.fl]:stateChecks[area()]],
    ["Before getting underway",practical]
  ];}
  const all=()=>sections().flatMap(([,rows])=>rows);
  function openPage(id){
    showPage(id);
    by(id).scrollTop=0;
    const helm=by("helmCheckLog");
    helm.hidden=id!=="helm";
  }
  function progress(){
    const rows=all();
    const assessed=rows.filter(([id])=>Object.hasOwn(statusLabels,answers[id]));
    const issues=assessed.filter(([id])=>answers[id]==="issue").length;
    by("preProgress").textContent=assessed.length+" of "+rows.length+" answered"+(issues?" · "+issues+(issues===1?" issue noted":" issues noted"):"");
    by("preSave").disabled=assessed.length!==rows.length;
    by("preSave").textContent=issues?"Save with issues":"Save check";
  }
  function renderChecklist(){
    const root=by("preRows");root.replaceChildren();
    for(const [label,rows] of sections()){
      const section=make("section");section.className="pre-group";
      section.append(make("h2",label));
      for(const [id,title,hint,source,allowNA] of rows){
        const row=make("div");row.className="pre-row";
        row.append(make("b",title),make("p",hint));
        const tag=make("small",source);tag.className="pre-meta";row.append(tag);
        const group=make("div");group.className="pre-statuses";
        group.setAttribute("role","group");group.setAttribute("aria-label",title);
        for(const status of allowNA?["ok","issue","na"]:["ok","issue"]){
          const btn=make("button",statusLabels[status]);btn.type="button";
          btn.dataset.result=status;btn.dataset.check=id;
          btn.setAttribute("aria-pressed",String(answers[id]===status));
          btn.addEventListener("click",()=>{
            if(answers[id]===status)delete answers[id];
            else answers[id]=status;
            for(const b of group.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.result===answers[id]));
            progress();
          });
          group.append(btn);
        }
        row.append(group);section.append(row);
      }
      root.append(section);
    }
    progress();
  }
  function resetCheck(){
    answers={};by("preTrip").value="";renderChecklist();
  }
  function saveCheck(){
    const rows=all();
    if(rows.some(([id,,,,allowNA])=>!Object.hasOwn(statusLabels,answers[id])||(!allowNA&&answers[id]==="na")))return;
    const now=new Date();
    const entry={id:globalThis.crypto?.randomUUID?.()||String(now.getTime()),at:now.toISOString(),version:VERSION,
      area:areaLabels[area()],trip:by("preTrip").value.trim().slice(0,80),lengthClass:"Recreational powerboat, 16 to under 26 ft",
      results:rows.map(([id,title,_hint,source])=>({title,source,status:answers[id]}))};
    try{
      const updated=[entry,...readLog()];
      localStorage.setItem(KEY,JSON.stringify(updated));
    }catch{
      by("preProgress").textContent="Couldn’t save on this device. Keep this page open and check browser storage.";
      return;
    }
    const hasIssues=entry.results.some(r=>r.status==="issue");
    resetCheck();openPage("helm");
    toast(hasIssues?"Saved with issues. Resolve them before launch.":"Prelaunch check saved.");
  }
  function showLog(from){
    if(from)logBack=from;
    const list=by("preEntries");list.replaceChildren();
    try{
      const entries=readLog();
      if(!entries.length)list.append(make("p","No saved checks yet. Skipped checks are not logged."));
      entries.forEach(entry=>{
        const issueCount=entry.results.filter(r=>r.status==="issue").length;
        const button=make("button",dateLabel(entry.at)+" · "+entry.area+(issueCount?" · "+issueCount+" issue"+(issueCount===1?"":"s"):" · No issues marked"));
        button.type="button";button.addEventListener("click",()=>showRecord(entry));
        list.append(button);
      });
    }catch{
      list.replaceChildren(make("p","The saved log could not be read on this device."));
    }
    openPage("prelaunchLog");
  }
  function showRecord(entry){
    record=entry;
    const view=by("preRecord");view.replaceChildren();
    view.append(make("h2",dateLabel(entry.at)),make("p",entry.area+" · "+entry.lengthClass));
    if(entry.trip)view.append(make("p","Trip: "+entry.trip));
    const count=entry.results.filter(r=>r.status==="issue").length;
    const status=make("p",count?count+" issue"+(count===1?"":"s")+" noted. Resolve before launch.":"No issues marked by the operator.");
    if(count)status.className="pre-issues";
    view.append(status);
    const list=make("ul");list.className="pre-record-lines";
    for(const item of entry.results){
      const row=make("li"),result=make("strong",statusLabels[item.status]||"Unknown");
      if(item.status==="issue")result.className="pre-issues";
      row.append(make("span",item.title),result);list.append(row);
    }
    view.append(list,make("p","Checklist version: "+entry.version));
    openPage("prelaunchRecord");
  }
  by("preExport").addEventListener("click",()=>{
    if(!record)return;
    const lines=["PRO-LINE COMMAND CENTER","PRELAUNCH RECORD",note,"",dateLabel(record.at),record.at+" (UTC)",record.area,record.lengthClass];
    if(record.trip)lines.push("Trip: "+record.trip);
    lines.push("",...record.results.map(r=>(statusLabels[r.status]||"Unknown")+": "+r.title+" ["+r.source+"]"),"","Checklist version: "+record.version);
    const url=URL.createObjectURL(new Blob([lines.join("\n")],{type:"text/plain;charset=utf-8"}));
    const download=make("a");download.href=url;download.download="prelaunch-"+record.at.slice(0,10)+".txt";
    document.body.append(download);download.click();download.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  });
  by("preJurisdiction").value="ga";
  by("preJurisdiction").addEventListener("change",()=>{
    for(const check of [...stateChecks.ga,...stateChecks.fl])delete answers[check[0]];
    renderChecklist();
  });
  by("preSkip").addEventListener("click",()=>{resetCheck();openPage("helm")});
  by("preSave").addEventListener("click",saveCheck);
  by("preViewLog").addEventListener("click",()=>showLog("prelaunch"));
  by("helmCheckLog").addEventListener("click",()=>showLog("helm"));
  by("preLogBack").addEventListener("click",()=>openPage(logBack));
  by("preRecordBack").addEventListener("click",()=>showLog());
  by("preStartNew").addEventListener("click",()=>{resetCheck();openPage("prelaunch")});
  renderChecklist();
})();
