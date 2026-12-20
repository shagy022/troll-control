(()=>{
  "use strict";
  const el=id=>document.getElementById(id);
  const tiles=[...document.querySelectorAll("[data-wx]")];
  const fields="temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m";
  const directions=["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];
  const descriptions={
    temperature:"Modeled air temperature near the surface, not water temperature.",
    wind:"Sustained wind near the surface. The compass shows where it’s blowing from.",
    gusts:"Modeled peak gusts near the surface.",
    rain:"Chance of precipitation in the hourly forecast period shown.",
    humidity:"Relative humidity near the surface.",
    feels:"Apparent air temperature, factoring in wind and humidity."
  };
  const R=6378137,width=512,height=384,scales=[1200000,600000,300000,160000,80000,40000];
  const pane=el("wxRadar");
  let camera=null,paintedCamera=null,drag=null;
  let location=null,zoom=3,selected="temperature",forecast=null,requestId=0,radarId=0,request=null,opened=false,loading=false;
  const formatted=(n,unit)=>Number.isFinite(n)?Math.round(n)+unit:"—";
  const hourLabel=t=>new Date(t*1000).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"});
  function mercator(lat,lon){
    const r=Math.PI/180,clamped=Math.max(-85,Math.min(85,lat));
    return [R*lon*r,R*Math.log(Math.tan(Math.PI/4+clamped*r/2))];
  }
  function urls(view){
    const {x,y,span}=view,vertical=span*height/width;
    const box=[x-span/2,y-vertical/2,x+span/2,y+vertical/2].map(Math.round).join(",");
    const base=new URL("https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/export");
    base.search=new URLSearchParams({bbox:box,bboxSR:"3857",imageSR:"3857",size:width+","+height,format:"png",f:"image"});
    const radar=new URL("https://mesonet.agron.iastate.edu/cgi-bin/wms/nexrad/n0q.cgi");
    radar.search=new URLSearchParams({SERVICE:"WMS",VERSION:"1.1.1",REQUEST:"GetMap",LAYERS:"nexrad-n0q",STYLES:"",SRS:"EPSG:3857",BBOX:box,WIDTH:width,HEIGHT:height,FORMAT:"image/png",TRANSPARENT:"TRUE",cache:Math.floor(Date.now()/300000)});
    return {base:base.href,radar:radar.href};
  }
  function imageInto(id,src){
    return new Promise(resolve=>{
      const image=new Image();
      const timer=setTimeout(()=>resolve(null),12000);
      image.alt=el(id).alt;
      image.draggable=false;
      image.id=id;
      image.onload=()=>{clearTimeout(timer);resolve(image.naturalWidth===width&&image.naturalHeight===height?image:null)};
      image.onerror=()=>{clearTimeout(timer);resolve(null)};
      image.src=src;
    });
  }
  function centeredView(point){
    const [x,y]=mercator(point.lat,point.lon);
    return {x,y,span:scales[zoom]};
  }
  function boundedView(view){
    const edge=Math.PI*R,halfX=view.span/2,halfY=halfX*height/width;
    return {span:view.span,x:Math.max(-edge+halfX,Math.min(edge-halfX,view.x)),
      y:Math.max(-edge+halfY,Math.min(edge-halfY,view.y))};
  }
  function paintView(view){
    if(!location||!view)return;
    const w=pane.clientWidth||width,h=pane.clientHeight||height;
    const vertical=view.span*height/width;
    if(paintedCamera){
      const dx=(paintedCamera.x-view.x)/view.span*w;
      const dy=(view.y-paintedCamera.y)/vertical*h;
      const ratio=paintedCamera.span/view.span;
      for(const id of ["wxBase","wxEcho"])el(id).style.transform="translate("+dx+"px,"+dy+"px) scale("+ratio+")";
    }
    const [px,py]=mercator(location.lat,location.lon);
    const pin=el("wxPin");
    pin.style.left=(50+(px-view.x)/view.span*100)+"%";
    pin.style.top=(50+(view.y-py)/vertical*100)+"%";
    const scale=el("wxScale");
    const latitude=Math.atan(Math.sinh(view.y/R));
    const miles=Math.round(view.span*Math.cos(latitude)/1609.344);
    scale.textContent="~"+miles+" mi across";
    scale.hidden=false;
  }
  async function renderRadar(){
    if(!camera)return;
    const view={...camera},id=++radarId;
    const {base,radar}=urls(view);
    el("wxOverlay").hidden=false;
    el("wxOverlay").textContent="Loading radar…";
    el("wxPlus").disabled=zoom>=scales.length-1;
    el("wxMinus").disabled=zoom<=0;
    el("wxCenter").disabled=false;
    if(!paintedCamera)el("wxPin").hidden=true;
    paintView(view);
    el("wxRadarStatus").textContent="Drag to look around. Radar shows recent rain, not a forecast.";
    const [map,echo]=await Promise.all([imageInto("wxBase",base),imageInto("wxEcho",radar)]);
    if(id!==radarId)return;
    el("wxBase").hidden=true;el("wxEcho").hidden=true;
    if(map)el("wxBase").replaceWith(map);
    if(echo)el("wxEcho").replaceWith(echo);
    paintedCamera=(map||echo)?view:null;
    el("wxPin").hidden=!(map||echo);
    el("wxOverlay").hidden=Boolean(map||echo);
    el("wxOverlay").textContent="Radar and map unavailable";
    paintView(drag?.view||camera);
    if(!echo)el("wxRadarStatus").textContent="Radar unavailable. A blank map does not mean clear weather.";
    else if(!map)el("wxRadarStatus").textContent="Radar loaded, but the background map is unavailable.";
  }
  function shiftedView(view,dx,dy){
    const w=pane.clientWidth||width,h=pane.clientHeight||height;
    return boundedView({span:view.span,x:view.x-dx*view.span/w,y:view.y+dy*(view.span*height/width)/h});
  }
  pane.addEventListener("pointerdown",e=>{
    if(!camera||drag||e.button!==0||e.target.closest("button"))return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:{...camera},view:{...camera},moved:false};
    pane.setPointerCapture?.(e.pointerId);
  });
  pane.addEventListener("pointermove",e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<5)return;
    drag.moved=true;
    pane.classList.add("panning");
    drag.view=shiftedView(drag.start,dx,dy);
    paintView(drag.view);
  });
  function finishDrag(e,commit){
    if(drag?.id!==e.pointerId)return;
    const gesture=drag;drag=null;
    pane.classList.remove("panning");
    if(commit&&gesture.moved){
      camera=gesture.view;renderRadar();
    }else paintView(camera);
  }
  pane.addEventListener("pointerup",e=>finishDrag(e,true));
  pane.addEventListener("pointercancel",e=>finishDrag(e,false));
  pane.addEventListener("lostpointercapture",e=>finishDrag(e,false));
  pane.addEventListener("keydown",e=>{
    if(!camera||e.target!==pane)return;
    const delta={ArrowLeft:[75,0],ArrowRight:[-75,0],ArrowUp:[0,75],ArrowDown:[0,-75]}[e.key];
    if(!delta)return;
    e.preventDefault();
    camera=shiftedView(camera,...delta);renderRadar();
  });
  function zoomBy(step){
    if(!camera)return;
    const next=Math.max(0,Math.min(scales.length-1,zoom+step));
    if(next===zoom)return;
    zoom=next;camera=boundedView({...camera,span:scales[zoom]});renderRadar();
  }
  function showDetail(){
    const rain=forecast?.rain?.[0];
    let note=descriptions[selected];
    if(selected==="rain"&&rain)note=formatted(rain.value,"%")+" chance through "+hourLabel(rain.time)+".";
    if(forecast)note+=" Model time: "+hourLabel(forecast.time)+".";
    el("wxDetail").textContent=note;
  }
  function renderForecast(data){
    forecast=data;
    const c=data?.current||{},degrees=c.wind_direction_10m;
    const wind=Number.isFinite(c.wind_speed_10m)?formatted(c.wind_speed_10m," mph")+(Number.isFinite(degrees)?" "+directions[Math.round(degrees/22.5)%16]:""):"—";
    const values={temperature:formatted(c.temperature_2m,"°F"),wind,gusts:formatted(c.wind_gusts_10m," mph"),rain:formatted(data?.rain?.[0]?.value,"%"),humidity:formatted(c.relative_humidity_2m,"%"),feels:formatted(c.apparent_temperature,"°F")};
    tiles.forEach(button=>{button.querySelector("strong").textContent=values[button.dataset.wx]});
    const hours=el("wxHourTiles");
    hours.replaceChildren();
    for(let i=0;i<3;i++){
      const hour=data?.rain?.[i],tile=document.createElement("span");
      const label=document.createElement("small"),value=document.createElement("b");
      label.textContent=hour?"By "+hourLabel(hour.time):"—";
      value.textContent=formatted(hour?.value,"%");
      tile.append(label,value);hours.append(tile);
    }
    showDetail();
  }
  async function fetchForecast(point,id){
    request?.abort();
    const controller=new AbortController();
    request=controller;
    const timeout=setTimeout(()=>controller.abort(),12000);
    const url=new URL("https://api.open-meteo.com/v1/forecast");
    url.search=new URLSearchParams({latitude:point.lat,longitude:point.lon,current:fields,hourly:"precipitation_probability",forecast_days:"2",timeformat:"unixtime",temperature_unit:"fahrenheit",wind_speed_unit:"mph",cell_selection:"nearest"});
    try{
      const res=await fetch(url,{signal:controller.signal});
      if(!res.ok)throw new Error("Forecast request failed");
      const {current,hourly}=await res.json();
      const now=Date.now()/1000;
      if(!Number.isFinite(current?.time)||now-current.time>7200||current.time-now>900)throw new Error("Forecast is stale");
      const rain=(hourly?.time||[]).map((time,i)=>({time,value:hourly?.precipitation_probability?.[i]}))
        .filter(hour=>hour.time>now&&hour.time<=now+10800).slice(0,3);
      if(id!==requestId)return;
      renderForecast({current,time:current.time,rain});
      el("wxLocation").textContent=point.label+" • Model "+hourLabel(current.time);
    }catch{
      if(id!==requestId)return;
      renderForecast(null);
      el("wxLocation").textContent=point.label+" • Up-to-date conditions unavailable. Try refresh.";
    }finally{
      clearTimeout(timeout);
      if(id===requestId){loading=false;el("wxLocate").disabled=false;el("wxRefresh").disabled=false}
    }
  }
  function setLocation(lat,lon,kind){
    const prev=location;
    location={lat:Number(lat.toFixed(3)),lon:Number(lon.toFixed(3)),kind,
      label:kind==="preview"?"Adel, GA preview • Not your GPS location":"Phone GPS"};
    if(!prev||prev.kind!==kind)zoom=3;
    if(!prev||prev.kind!==kind||prev.lat!==location.lat||prev.lon!==location.lon){
      drag=null;pane.classList.remove("panning");
      camera=boundedView(centeredView(location));
    }
    const id=++requestId;
    loading=true;
    el("wxRefresh").disabled=true;
    el("wxLocation").textContent=location.label+" • Loading conditions…";
    renderForecast(null);
    renderRadar();
    fetchForecast(location,id);
  }
  function locate(){
    const id=++requestId;
    request?.abort();
    loading=true;
    el("wxLocate").disabled=true;
    el("wxRefresh").disabled=true;
    el("wxLocation").textContent="Getting your phone’s location…";
    const failed=()=>{
      if(id!==requestId)return;
      loading=false;
      el("wxLocate").disabled=false;
      el("wxRefresh").disabled=!location;
      el("wxLocation").textContent=location?"GPS unavailable • Still showing "+location.label:"GPS unavailable. Allow location in your browser, or use the labeled Adel preview.";
    };
    if(!navigator.geolocation){failed();return}
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if(id!==requestId)return;
      if(!Number.isFinite(coords.latitude)||!Number.isFinite(coords.longitude)){failed();return}
      setLocation(coords.latitude,coords.longitude,"gps");
    },failed,{enableHighAccuracy:false,timeout:10000,maximumAge:120000});
  }
  el("openWeather").addEventListener("click",()=>{
    showPage("weather");
    if(!opened){opened=true;locate()}
    else if(location?.kind==="gps"&&!loading&&(!forecast||Date.now()/1000-forecast.time>900))locate();
  });
  el("wxBack").addEventListener("click",()=>{showPage("helm");el("openWeather").focus()});
  el("wxLocate").addEventListener("click",locate);
  el("wxPreview").addEventListener("click",()=>setLocation(31.1373,-83.4241,"preview"));
  el("wxRefresh").addEventListener("click",()=>{
    if(location?.kind==="preview")setLocation(location.lat,location.lon,"preview");
    else locate();
  });
  el("wxPlus").addEventListener("click",()=>zoomBy(1));
  el("wxMinus").addEventListener("click",()=>zoomBy(-1));
  el("wxCenter").addEventListener("click",()=>{
    if(location){camera=boundedView(centeredView(location));renderRadar()}
  });
  tiles.forEach(button=>button.addEventListener("click",()=>{
    selected=button.dataset.wx;
    tiles.forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
    showDetail();
  }));
})();
