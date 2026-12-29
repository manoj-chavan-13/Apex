// Keep an initialization exception visible even if the render loop never starts.
window.addEventListener('error',function reportStartup(e){
  const splash=document.getElementById('loading');
  if(!splash||splash.hidden||!e.message)return;
  const note=document.createElement('pre');
  note.style.cssText='white-space:pre-wrap;max-width:82vw;color:#fff;background:#101923;padding:16px';
  note.textContent=e.message+(e.lineno?' • Line '+e.lineno+(e.colno?', column '+e.colno:''):'');
  const source=e.filename?.split('/').pop();
  if(source)note.textContent+=' • '+source;
  splash.replaceChildren(note);
});
