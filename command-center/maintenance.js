(()=>{
  "use strict";
  const el=id=>document.getElementById(id);
  const KEY="proLineMaintenanceV1";
  const templates=[
    ["separator","Fuel / water separator","Fuel & oil"],["fuel","Engine fuel filter(s)","Fuel & oil"],
    ["oilfilter","Two-stroke oil injection filter / strainer","Fuel & oil"],["hoses","Fuel and oil hoses, primer bulb and clamps","Fuel & oil"],
    ["thermo","Thermostats and seals","Cooling"],["pump","Water pump impeller / kit","Cooling"],
    ["gear","Lower-unit gear oil and drain-plug seals","Gearcase & prop"],["prop","Propeller, shaft and retaining hardware","Gearcase & prop"],
    ["anodes","Sacrificial anodes","Gearcase & prop"],["plugs","Spark plugs","Ignition & electrical"],
    ["battery","Battery and terminals","Ignition & electrical"],["steering","Steering, throttle and shift linkage","Boat & rigging"],
    ["grease","Grease points and pivot fittings","Boat & rigging"],["trim","Power trim / tilt inspection and fluid","Boat & rigging"],
    ["flush","Saltwater flush / seasonal storage prep","Boat & rigging"]
  ];
  const fresh=(id,name,group)=>({id,name,group,part:"",months:null,intervalHours:null,lastDate:"",lastHours:null,history:[]});
  const base=()=>({hours:null,items:templates.map(r=>fresh(...r))});
  let data=base(),back="helm",storageError=false;
  const make=(tag,txt)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;return n;};
  const pad=n=>String(n).padStart(2,"0");
  const dateKey=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
  const number=v=>v===""||v==null?null:Number(v);
  const hourLabel=v=>Number(v.toFixed(1)).toLocaleString(undefined,{maximumFractionDigits:1})+" h";
  function date(v){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(v||""))return null;
    const [y,m,d]=v.split("-").map(Number);
    if(y<1900||y>9999)return null;
    const parsed=new Date(y,m-1,d,12);
    return dateKey(parsed)===v?parsed:null;
  }
  const dateLabel=d=>d.toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"});
  function afterMonths(key,months){
    const last=date(key);
    if(!last||!Number.isInteger(months)||months<=0)return null;
    const next=new Date(last.getFullYear(),last.getMonth()+months,1,9);
    next.setDate(Math.min(last.getDate(),new Date(next.getFullYear(),next.getMonth()+1,0).getDate()));
    return next;
  }
  function due(item,reading=data.hours,today=dateKey(new Date())){
    const at=afterMonths(item.lastDate,item.months);
    const h=Number.isFinite(item.intervalHours)&&Number.isFinite(item.lastHours)?Math.round((item.lastHours+item.intervalHours)*10)/10:null;
    const dateDue=at&&dateKey(at)<=today;
    const hourDue=h!==null&&Number.isFinite(reading)&&reading>=h;
    return {at,h,isDue:Boolean(dateDue||hourDue)};
  }
  function dueText(item){
    const {at,h,isDue}=due(item);
    const parts=[at?dateLabel(at):"",h!==null?hourLabel(h):""].filter(Boolean);
    if(!parts.length)return item.months||item.intervalHours?"Log a service to start the schedule":"No interval set";
    return (isDue?"DUE · ":"Next: ")+parts.join(" or ")+(h!==null&&data.hours===null?" · enter current hours":"");
  }
  function read(){
    try{
      const raw=localStorage.getItem(KEY);
      if(!raw){storageError=false;return base()}
      const d=JSON.parse(raw);
      if(!d||!Array.isArray(d.items)||d.items.some(x=>!x||typeof x.id!=="string"||typeof x.name!=="string"||!Array.isArray(x.history)))throw Error();
      storageError=false;
      return d;
    }catch{storageError=true;return base()}
  }
  function badge(){
    const n=data.items.filter(i=>due(i).isDue).length;
    el("mtBadge").hidden=n===0;
    el("mtBadge").textContent=n;
    el("openMaintenance").setAttribute("aria-label",n?"Maintenance, "+n+" due":"Maintenance");
  }
  function status(message){
    el("mtStatus").textContent=message;
  }
  function save(next,message){
    if(storageError){status("Saved maintenance data could not be read. Nothing was overwritten.");return false}
    try{localStorage.setItem(KEY,JSON.stringify(next))}
    catch{status("Couldn’t save service data on this device.");return false}
    data=next;render();status(message);return true;
  }
  function update(item,patch,message,hours=data.hours){
    return save({...data,hours,items:data.items.map(x=>x.id===item.id?{...x,...patch}:x)},message);
  }
  function inputField(name,attrs,value,wide=false){
    const label=make("label",name),control=make("input");
    if(wide)label.className="mt-wide";
    for(const [k,v] of Object.entries(attrs))control.setAttribute(k,v);
    control.value=value??"";
    label.append(control);
    return [label,control];
  }
  function button(label,type="button"){
    const b=make("button",label);b.type=type;return b;
  }
  function buildItem(item,opened){
    const card=make("details");card.className="mt-card";
    card.dataset.serviceId=item.id;card.open=opened;
    card.toggleAttribute("open",opened);
    card.classList.toggle("mt-due",due(item).isDue);
    const summary=make("summary",item.name);
    summary.append(make("small",dueText(item)+(item.part?" · Part "+item.part:"")));
    const content=make("div");content.className="mt-body";

    const config=make("form"),cfg=make("div");cfg.className="mt-fields";
    const [partLabel,part]=inputField("Part number / kit", {type:"text",maxlength:"64",placeholder:"Exact number from the part or manual"},item.part,true);
    const [mLabel,m]=inputField("Repeat every (months)",{type:"number",min:"1",max:"240",step:"1",inputmode:"numeric"},item.months);
    const [hLabel,h]=inputField("Repeat every (engine hours)",{type:"number",min:"0.1",max:"10000",step:".1",inputmode:"decimal"},item.intervalHours);
    cfg.append(partLabel,mLabel,hLabel);
    const cal=button("Calendar");cal.disabled=!due(item).at;
    cal.setAttribute("aria-label","Download date reminder for "+item.name);
    cal.addEventListener("click",()=>downloadCalendar(item));
    const settingsActions=make("div");settingsActions.className="mt-actions";settingsActions.append(button("Save part & interval","submit"),cal);
    config.append(cfg,settingsActions);
    function currentSettings(){
      const months=number(m.value),intervalHours=number(h.value);
      if(months!==null&&(!Number.isInteger(months)||months<1||months>240)||intervalHours!==null&&(!Number.isFinite(intervalHours)||intervalHours<.1||intervalHours>10000)){
        status("Enter a valid interval, or leave it blank.");return null;
      }
      return {part:part.value.trim().slice(0,64),months,intervalHours};
    }
    config.addEventListener("submit",e=>{
      e.preventDefault();
      const settings=currentSettings();
      if(settings)update(item,settings,"Saved "+item.name.toLowerCase()+".");
    });

    const service=make("form"),fields=make("div");fields.className="mt-fields";
    const [dLabel,d]=inputField("Service date",{type:"date",required:"",min:"1900-01-01",max:dateKey(new Date())},dateKey(new Date()));
    const [shLabel,sh]=inputField("Hours at service",{type:"number",min:"0",max:"99999",step:".1",inputmode:"decimal"},data.hours);
    const [nLabel,n]=inputField("Service note (optional)",{type:"text",maxlength:"100",placeholder:"Notes or what was replaced"},"",true);
    fields.append(dLabel,shLabel,nLabel);service.append(fields,button("Log completed service","submit"));
    service.addEventListener("submit",e=>{
      e.preventDefault();
      const when=d.value,atHours=number(sh.value);
      if(!date(when)||when>dateKey(new Date())||atHours!==null&&(!Number.isFinite(atHours)||atHours<0||atHours>99999)){status("Check the service date and hours.");return}
      const settings=currentSettings();if(!settings)return;
      if(settings.intervalHours!==null&&atHours===null){status("Enter the engine hours at this service to restart its hour interval.");return}
      if(item.lastDate&&when<item.lastDate||Number.isFinite(item.lastHours)&&Number.isFinite(atHours)&&atHours<item.lastHours){status("This entry is older than the latest service for this item. Use the latest service date and meter reading.");return}
      const entry={date:when,hours:atHours,part:settings.part,note:n.value.trim().slice(0,100)};
      const current=atHours===null?data.hours:Math.max(atHours,data.hours??0);
      const patch={...settings,lastDate:when,lastHours:atHours,history:[entry,...item.history]};
      update(item,patch,"Logged "+item.name.toLowerCase()+". Next service recalculated.",current);
    });

    const history=make("details"),histTitle=make("summary","Service history ("+item.history.length+")");
    history.append(histTitle);
    const historyList=make("ul");historyList.className="mt-history";
    if(!item.history.length)historyList.append(make("li","No service logged."));
    for(const row of item.history){
      historyList.append(make("li",[row.date,Number.isFinite(row.hours)?hourLabel(row.hours):"",row.part?"Part "+row.part:"",row.note].filter(Boolean).join(" · ")));
    }
    history.append(historyList);
    content.append(config,service,history);card.append(summary,content);
    return card;
  }
  function render(){
    badge();el("mtHours").value=data.hours??"";
    const list=el("mtList");
    const opened=new Set([...list.querySelectorAll(".mt-card[open]")].map(n=>n.dataset.serviceId));
    list.replaceChildren();
    const groups=Map.groupBy?Map.groupBy(data.items,i=>i.group):data.items.reduce((m,i)=>(m.set(i.group,[...(m.get(i.group)||[]),i]),m),new Map());
    for(const [title,items] of groups){
      const header=make("h2",title);header.className="mt-section-title";list.append(header);
      for(const item of items)list.append(buildItem(item,opened.has(item.id)));
    }
  }
  const icsText=x=>x.replace(/\\/g,"\\\\").replace(/[\r\n]+/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");
  const icsTime=d=>d.toISOString().replace(/[-:]|\.\d{3}/g,"");
  function fold(line){
    const encoder=new TextEncoder(),parts=[];let part="",count=0;
    for(const c of line){const bytes=encoder.encode(c).length;if(count+bytes>73){parts.push(part);part=" ";count=1}part+=c;count+=bytes}
    return [...parts,part].join("\r\n");
  }
  function calendarFile(item,now=new Date()){
    const {at,h}=due(item);
    if(!at)return null;
    const start=at>now?at:new Date(now.getTime()+5*60000);
    const title="Service: "+item.name;
    const desc="Scheduled date "+dateKey(at)+(item.part?". Part/kit: "+item.part:"")+(h!==null?". Also due at "+hourLabel(h)+" if reached sooner":"")+".";
    return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Pro-Line Command Center//Maintenance//EN","BEGIN:VEVENT",
      "UID:maint-"+item.id+"-"+dateKey(at)+"@troll-control.shagy022.github.io","DTSTAMP:"+icsTime(now),"DTSTART:"+icsTime(start),"DURATION:PT15M",
      "SUMMARY:"+icsText(title),"DESCRIPTION:"+icsText(desc),"BEGIN:VALARM","ACTION:DISPLAY","TRIGGER:PT0M","DESCRIPTION:"+icsText(title),"END:VALARM","END:VEVENT","END:VCALENDAR"].map(fold).join("\r\n")+"\r\n";
  }
  function downloadCalendar(item){
    const text=calendarFile(item);if(!text)return;
    const url=URL.createObjectURL(new Blob([text],{type:"text/calendar;charset=utf-8"}));
    const a=make("a");a.href=url;a.download="pro-line-service-"+item.id+".ics";document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    status("Add the downloaded event to your calendar and confirm the alert.");
  }
  el("openMaintenance").addEventListener("click",()=>{
    back=document.querySelector(".page.active")?.id||"helm";
    if(back==="maintenance")return;
    data=read();showPage("maintenance");el("maintenance").scrollTop=0;render();
    status(storageError?"Saved maintenance data could not be read.":"");
  });
  el("mtBack").addEventListener("click",()=>showPage(back));
  el("mtHoursForm").addEventListener("submit",e=>{
    e.preventDefault();
    const hours=number(el("mtHours").value);
    const minimum=Math.max(0,...data.items.map(i=>i.lastHours??0));
    if(!Number.isFinite(hours)||hours<minimum||hours>99999){status("Enter valid engine hours, no lower than the most recent logged service reading.");return}
    save({...data,hours},"Engine hours saved. Due items updated.");
  });
  el("mtAdd").addEventListener("submit",e=>{
    e.preventDefault();
    const name=el("mtName").value.trim().slice(0,55);if(!name)return;
    const id=globalThis.crypto?.randomUUID?.()||"service-"+Date.now();
    if(save({...data,items:[...data.items,fresh(id,name,"Custom items")]},"Added "+name+"."))el("mtName").value="";
  });
  data=read();badge();
  document.addEventListener("visibilitychange",()=>{if(!document.hidden){data=read();if(el("maintenance").classList.contains("active"))render();else badge()}});
})();
