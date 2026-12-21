(() => {
 const buttons=[...document.querySelectorAll('[data-install-command]')];
 const dialog=document.getElementById('ccInstallDialog');
 const standalone=matchMedia('(display-mode: standalone)');
 let pending=null;
 function display(){for(const b of buttons)b.hidden=standalone.matches||navigator.standalone===true;}
 display();standalone.addEventListener?.('change',display);
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();pending=event;});
 window.addEventListener('appinstalled',()=>{pending=null;for(const b of buttons)b.hidden=true;});
 for(const b of buttons)b.addEventListener('click',async()=>{
   if(pending){
     const prompt=pending;pending=null;
     try{await prompt.prompt();return;}catch{}
   }
   if(!dialog.open)dialog.showModal();
 });
 document.getElementById('ccInstallClose').addEventListener('click',()=>dialog.close());
})();
