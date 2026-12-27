/* Casy Studio: laeuft im <head>, bevor die Seite zeichnet.
   1. Sprache: Wer eine Sprache gewaehlt hat (de, en, es …), landet auf derselben Seite in seiner Sprache
      (localStorage casy_lang, siehe Datenschutzerklaerung Abschnitt 6). Englisch ist index.html bzw. der Ordner, Deutsch de.html.
      Beim ersten Besuch ohne Wahl entscheidet die Browsersprache; gespeichert wird erst, wenn jemand selbst umschaltet.
      Ist der Speicher gesperrt (privates Fenster), gibt es keine Automatik.
   2. Darstellung: System, Hell oder Dunkel. Gewaehlt ueber die Knoepfe oben, gemerkt nur fuer die laufende Sitzung
      (sessionStorage casy_theme, ebenfalls Abschnitt 6). Vorgabe System. */
(function(){
  var path=location.pathname, isDe=/\/de\.html$/.test(path), saved=null, ok=true;
  try{ saved=localStorage.getItem('casy_lang'); }catch(e){ ok=false; }
  // Alte Verweise auf die Startseite mit ?app=… fuehren zur App-Seite
  var app=(location.search.match(/[?&]app=(shutterlife|sequenz|sqnz)\b/)||[])[1];
  if(app && /^\/((de|index)\.html)?$/.test(path)){ location.replace('/'+(app==='sqnz'?'sequenz':app)+'/'+(isDe?'de.html':'')); return; }
  var want=saved;
  // ohne lesbaren Speicher keine Automatik: sonst kaeme man von der deutschen nie auf die englische Seite
  if(ok && !want && !isDe && !/\.html$/.test(path.replace(/index\.html$/,''))){
    // Erster Besuch auf einer englischen Adresse: deutscher Browser bekommt die deutsche Seite
    var nav=(navigator.languages&&navigator.languages[0])||navigator.language||'';
    if(/^de\b/i.test(nav)) want='de';
  }
  if(want==='de' && !isDe){
    var de=/\/$/.test(path) ? path+'de.html' : /\/index\.html$/.test(path) ? path.replace(/index\.html$/,'de.html') : null;
    // location.origin als Zeichenkette davor: so bleibt das Ziel auf dieser Domain, auch wenn der Pfad mit // beginnt
    if(de){ location.replace(location.origin+de+location.search+location.hash); return; }
  }
  // Gewaehlte Sprache: Gibt es diese Seite darin (hreflang im Kopf), dorthin; sonst bleibt die Seite, wie sie ist.
  var cur=document.documentElement.lang;
  if(saved && saved!==cur){
    var alt=document.querySelector('link[rel="alternate"][hreflang="'+saved+'"]');
    if(alt){ var u=new URL(alt.href); if(u.pathname!==path) location.replace(location.origin+u.pathname+location.search+location.hash); }
  }
})();
(function(){
  var choice='system', mq=matchMedia('(prefers-color-scheme: dark)'), root=document.documentElement;
  try{ choice=sessionStorage.getItem('casy_theme')||'system'; }catch(e){}
  function apply(){ root.setAttribute('data-theme', choice==='system' ? (mq.matches?'dark':'light') : choice); }
  apply();
  function systemWechsel(){ if(choice==='system') apply(); }
  if(mq.addEventListener) mq.addEventListener('change',systemWechsel); else mq.addListener(systemWechsel);  // Safari vor 14: nur addListener
  window.casyTheme={
    get:function(){ return choice; },
    set:function(v){ choice=v; try{ v==='system' ? sessionStorage.removeItem('casy_theme') : sessionStorage.setItem('casy_theme',v); }catch(e){} apply(); }
  };
})();
