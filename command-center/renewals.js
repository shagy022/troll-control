(()=>{
  "use strict";
  const el=id=>document.getElementById(id);
  const KEY="proLineExpirationDatesV1";
  const defaults=[["registration","Vessel registration / decal"],["flares","Pyrotechnic distress signals / flares"],["extinguisher","Fire extinguisher replacement or service"]];
  const base=()=>defaults.map(([id,name])=>({id,name,expires:""}));
  const pad=n=>String(n).padStart(2,"0");
  const dateKey=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
  const make=(tag,value)=>{const n=document.createElement(tag);if(value!=null)n.textContent=value;return n;};
  let back="prelaunch",items=[],storageError=false;
  function parseDate(s){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(s||""))return null;
    const [y,m,d]=s.split("-").map(Number);
    if(y<1900||y>9999)return null;
    const out=new Date(y,m-1,d,12);
    return dateKey(out)===s?out:null;
  }
  function twoMonthsBefore(s){
    const d=parseDate(s);if(!d)return null;
    const start=new Date(d.getFullYear(),d.getMonth()-2,1,9);
    const max=new Date(start.getFullYear(),start.getMonth()+1,0).getDate();
    start.setDate(Math.min(max,d.getDate()));
    return start;
  }
  const format=d=>d.toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"});
  function state(item){
    if(!parseDate(item.expires))return "none";
    const today=dateKey(new Date());
    if(today>item.expires)return "expired";
    if(today===item.expires)return "today";
    return today>=dateKey(twoMonthsBefore(item.expires))?"due":"upcoming";
  }
  function read(){
    try{
      const raw=localStorage.getItem(KEY);
      if(raw===null)return base();
      const v=JSON.parse(raw);
      if(!Array.isArray(v)||v.some(i=>!i||typeof i.name!=="string"||typeof i.id!=="string"))throw Error();
      return v;
    }catch{
      storageError=true;
      return base();
    }
  }
  function write(list,message){
    if(storageError){el("renewStatus").textContent="Couldn’t read the saved dates on this browser; they were not overwritten.";return false}
    try{localStorage.setItem(KEY,JSON.stringify(list))}
    catch{el("renewStatus").textContent="Couldn’t save the date on this device.";return false}
    items=list;render();el("renewStatus").textContent=message;return true;
  }
  function badge(){
    const n=items.filter(i=>["due","today","expired"].includes(state(i))).length;
    const mark=el("renewBadge");mark.textContent=String(n);mark.hidden=n===0;
    for(const id of ["renewFromCheck","renewFromLog"]){
      const b=el(id);b.textContent=n?"Expiration reminders · "+n+" due":"Expiration reminders";
      b.classList.toggle("renew-warn",n>0);
    }
  }
  function render(){
    badge();
    const root=el("renewItems");root.replaceChildren();
    for(const item of items){
      const row=make("section");row.className="renew-row";
      const title=make("h2",item.name);
      const status=state(item);
      const due=twoMonthsBefore(item.expires);
      const detail=make("p",status==="none"?"No date set":
        (status==="expired"?"Expired ":status==="today"?"Expires today · ":status==="due"?"Renewal due · Expires ":"Expires ")+format(parseDate(item.expires))+
        (status==="upcoming"?" · Reminder "+format(due):""));
      if(["due","today","expired"].includes(status))detail.className="renew-warn";
      const form=make("form"),label=make("label","Expiration or replacement date");
      const input=make("input");input.type="date";input.required=true;input.min="1900-01-01";input.max="9999-12-31";
      input.value=item.expires;label.append(input);
      const save=make("button",item.expires?"Update date":"Save date");save.type="submit";
      const calendar=make("button","Calendar");calendar.type="button";calendar.disabled=status==="none";
      calendar.setAttribute("aria-label","Download calendar reminder for "+item.name);
      calendar.addEventListener("click",()=>downloadReminder(item));
      form.append(label,save,calendar);
      form.addEventListener("submit",e=>{
        e.preventDefault();
        if(!parseDate(input.value)){el("renewStatus").textContent="Enter a valid date.";return}
        write(items.map(x=>x.id===item.id?{...x,expires:input.value}:x),"Date saved. Use Calendar to add the off-app reminder.");
      });
      row.append(title,detail,form);root.append(row);
    }
  }
  const icsText=x=>x.replace(/\\/g,"\\\\").replace(/[\r\n]+/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");
  const icsTime=d=>d.toISOString().replace(/[-:]|\.\d{3}/g,"");
  function fold(line){
    const encoder=new TextEncoder();let part="",count=0;const parts=[];
    for(const c of line){
      const bytes=encoder.encode(c).length;
      if(count+bytes>73){parts.push(part);part=" ";count=1}
      part+=c;count+=bytes;
    }
    return [...parts,part].join("\r\n");
  }
  function reminderFile(item,now=new Date()){
    const due=twoMonthsBefore(item.expires);
    if(!due)return null;
    const start=due>now?due:new Date(now.getTime()+5*60000);
    const summary="Renew: "+item.name;
    const description=item.name+" expiration or replacement date: "+item.expires+". Update the saved date in Pro-Line after renewal.";
    const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Pro-Line Command Center//Renewals//EN","CALSCALE:GREGORIAN","BEGIN:VEVENT",
      "UID:"+item.id+"-"+item.expires+"@troll-control.shagy022.github.io","DTSTAMP:"+icsTime(now),
      "DTSTART:"+icsTime(start),"DURATION:PT15M","SUMMARY:"+icsText(summary),"DESCRIPTION:"+icsText(description),
      "BEGIN:VALARM","ACTION:DISPLAY","TRIGGER:PT0M","DESCRIPTION:"+icsText(summary),"END:VALARM","END:VEVENT","END:VCALENDAR"];
    return lines.map(fold).join("\r\n")+"\r\n";
  }
  function downloadReminder(item){
    const ics=reminderFile(item);if(!ics)return;
    const url=URL.createObjectURL(new Blob([ics],{type:"text/calendar;charset=utf-8"}));
    const a=make("a");a.href=url;a.download="pro-line-reminder-"+item.expires+".ics";document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    el("renewStatus").textContent="Calendar file downloaded. Open it in your calendar, save it, and check that an alert is set.";
  }
  function open(from){
    back=from;items=read();render();showPage("renewals");el("renewals").scrollTop=0;
    el("renewStatus").textContent=storageError?"Saved dates couldn’t be read in this browser.":"";
  }
  el("renewFromCheck").addEventListener("click",()=>open("prelaunch"));
  el("renewFromLog").addEventListener("click",()=>open("prelaunchLog"));
  el("renewBack").addEventListener("click",()=>showPage(back));
  el("renewAdd").addEventListener("submit",e=>{
    e.preventDefault();
    const name=el("renewName").value.trim().slice(0,55);
    if(!name)return;
    const id=globalThis.crypto?.randomUUID?.()||"gear-"+Date.now()+"-"+items.length;
    if(write([...items,{id,name,expires:""}],"Item added. Enter its expiration date."))el("renewName").value="";
  });
  items=read();badge();
  document.addEventListener("visibilitychange",()=>{if(!document.hidden){items=read();if(el("renewals").classList.contains("active"))render();else badge()}});
})();
