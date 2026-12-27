/* Casy Studio: Verhalten aller Seiten. Laeuft am Ende von <body>; nichts davon landet auf window. */
(function(){
  'use strict';

  /* Gemeinsam genutzt: Sprache der Seite, „Bewegung reduzieren", Kontaktadresse */
  // Oberflaechentexte gibt es auf Deutsch, Englisch und Spanisch; jede andere Sprache bekommt die englischen
  const lang=['de','es'].includes(document.documentElement.lang) ? document.documentElement.lang : 'en';
  const wort=(en,de,es)=>lang==='de' ? de : lang==='es' ? es : en;
  const bewegungAus=matchMedia('(prefers-reduced-motion: reduce)'), reducedMotion=()=>bewegungAus.matches;
  const MAIL='support@casystudio.com';
  // Safari vor Version 14 kennt an MediaQueryList nur addListener
  function beiAenderung(mq, fn){ if(mq.addEventListener) mq.addEventListener('change', fn); else mq.addListener(fn); }
  // Aufklappbares: Klick daneben schliesst, Esc schliesst und gibt den Fokus an den Knopf zurueck
  function schliessenVonAussen(box, istOffen, zu, knopf){
    document.addEventListener('click', e=>{ if(!box.contains(e.target)) zu(); });
    document.addEventListener('keydown', e=>{ if(e.key==='Escape' && istOffen()){ zu(); knopf.focus(); } });
  }

  /* ============ Fehler und Ausfaelle sichtbar machen ============
     Steht als Erstes, damit auch Fehler im Rest dieser Datei gemeldet werden.
     Auf einer Seite ohne Server koennen vier Dinge schiefgehen: das Skript bricht ab (Knoepfe tot),
     das Netz fehlt (App-Store-Links), ein Bild fehlt, oder das Mailprogramm oeffnet nicht.
     Jeder Fall bekommt eine Rueckmeldung mit Ausweg. Nichts davon blockiert die Seite. */
  (function(){
    let leiste, schliessTimer;
    function bauen(){
      if(leiste) return leiste;
      leiste=document.createElement('div');
      leiste.className='hinweis'; leiste.setAttribute('role','status'); leiste.setAttribute('aria-live','polite');
      leiste.innerHTML='<span class="txt"></span><button type="button" class="tun" hidden></button><button type="button" class="zu" aria-label="Schließen">&times;</button>';
      leiste.querySelector('.zu').addEventListener('click',()=>verbergen());
      document.body.appendChild(leiste);
      return leiste;
    }
    function verbergen(){ if(leiste) leiste.classList.remove('an'); clearTimeout(schliessTimer); }
    /* text: Meldung · aktion: {text, tun} oder null · dauer: ms, 0 = bleibt stehen */
    function zeigen(text, aktion, dauer){
      const l=bauen();
      // Text erst im naechsten Frame: ein frisch eingehaengter Live-Bereich wird sonst nicht vorgelesen
      requestAnimationFrame(()=>{ l.querySelector('.txt').textContent=text; });
      const knopf=l.querySelector('.tun');
      if(aktion){ knopf.hidden=false; knopf.textContent=aktion.text; knopf.onclick=aktion.tun; }
      else { knopf.hidden=true; knopf.onclick=null; }
      l.querySelector('.zu').setAttribute('aria-label', wort('Dismiss','Schließen','Cerrar'));
      l.classList.add('an');
      clearTimeout(schliessTimer);
      if(dauer) schliessTimer=setTimeout(verbergen, dauer);
      // mit Knopf: stehen lassen, solange Maus oder Fokus darin sind (WCAG 2.2.1)
      l.onpointerenter=l.onfocusin=()=>clearTimeout(schliessTimer);
      l.onpointerleave=l.onfocusout=()=>{ if(dauer && !l.contains(document.activeElement)) schliessTimer=setTimeout(verbergen, dauer); };
    }
    bauen(); // Live-Bereich steht von Anfang an im DOM

    /* 1 · Skriptfehler: nur EINMAL melden, sonst haemmert eine kaputte Schleife den Nutzer zu */
    let schonGemeldet=false;
    function skriptfehler(){
      if(schonGemeldet) return; schonGemeldet=true;
      zeigen(wort('Something on this page did not work. Reloading usually helps.',
                  'Etwas auf dieser Seite hat nicht funktioniert. Meist hilft ein Neuladen.',
                  'Algo en esta página no ha funcionado. Normalmente ayuda volver a cargarla.'),
             {text: wort('Reload','Neu laden','Volver a cargar'), tun:()=>location.reload()}, 0);
    }
    // nur Fehler aus unseren eigenen Skripten; Browser-Erweiterungen melden sich mit fremder Adresse
    addEventListener('error', e=>{ if(e && e.target && e.target!==window) return; if(e.filename && !e.filename.startsWith(location.origin+'/assets/')) return; skriptfehler(); }, true);
    addEventListener('unhandledrejection', skriptfehler);

    /* 2 · Kein Netz: die Seite laeuft weiter, App Store und QR brauchen aber eine Verbindung */
    function netzlage(){
      if(navigator.onLine===false){
        zeigen(wort('No internet connection. The page keeps working, links to the App Store do not.',
                    'Keine Internetverbindung. Die Seite funktioniert weiter, Links zum App Store nicht.',
                    'Sin conexión a internet. La página sigue funcionando; los enlaces al App Store, no.'), null, 0);
      } else verbergen();
    }
    addEventListener('offline', netzlage); addEventListener('online', netzlage);
    if(navigator.onLine===false) netzlage();

    /* 3 · Bild fehlt: ruhige Flaeche mit dem Alternativtext statt kaputtem Symbol */
    function bildFehlt(el){
      if(!el || el.tagName!=='IMG' || el.dataset.fehltBehandelt) return;
      el.dataset.fehltBehandelt='1';
      const txt=el.getAttribute('alt');
      el.classList.add('fehlt');
      el.removeAttribute('src');
      if(txt){ el.setAttribute('role','img'); el.setAttribute('aria-label', txt); } // Deko-Bilder (alt="") bleiben stumm
    }
    addEventListener('error', e=>bildFehlt(e.target), true);
    // Bilder, die schon vor diesem Skript gescheitert sind, haben ihr error-Ereignis verpasst
    // SVG ohne width/height (QR-Codes) melden in manchen Browsern naturalWidth 0, obwohl sie da sind: ausnehmen
    [...document.images].forEach(im=>{ if(im.complete && im.naturalWidth===0 && !/\.svg(\?|#|$)/i.test(im.currentSrc||im.src)) bildFehlt(im); });

    /* 4 · Mail-Knopf: ohne eingerichtetes Mailprogramm passiert sonst gar nichts */
    document.addEventListener('click', e=>{
      const a=e.target.closest && e.target.closest('a[href^="mailto:"]');
      if(!a) return;
      const adresse=decodeURIComponent(a.getAttribute('href').slice(7).split('?')[0]);
      setTimeout(()=>{
        zeigen(wort('Your mail app should have opened. If not, write to ',
                    'Dein Mailprogramm sollte sich geöffnet haben. Falls nicht, schreib an ',
                    'Tu app de correo debería haberse abierto. Si no, escribe a ')+adresse,
               {text: wort('Copy address','Adresse kopieren','Copiar dirección'), tun:()=>{
                  const fertig=()=>zeigen(wort('Address copied.','Adresse kopiert.','Dirección copiada.'), null, 2600);
                  const misslungen=()=>zeigen(wort('Copying did not work. The address is ','Kopieren hat nicht geklappt. Die Adresse lautet ','No se ha podido copiar. La dirección es ')+adresse, null, 7000);
                  if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(adresse).then(fertig, misslungen);
                  else misslungen();
               }}, 9000);
      }, 800);
    });
  })();

  /* Galerie-Band am Handy: je Kasten (iPhone, iPad, Mac, Apple Watch) eine eigene Steuerung. Knoepfe springen um
     eine Ansicht, der Zaehler folgt auch beim Wischen. data-per="1": ein Geraet pro Ansicht. Am Desktop ist die
     Leiste per CSS ausgeblendet. */
  function makeGal(box){
    const gal=box.querySelector('.ad-gal'); if(!gal) return null;
    const per=+(gal.dataset.per||2);
    const imgs=[...gal.querySelectorAll('img')], pagesN=Math.ceil(imgs.length/per);
    const prev=box.querySelector('.ad-gal-btn[data-dir="-1"]'), next=box.querySelector('.ad-gal-btn[data-dir="1"]');
    const count=box.querySelector('.ad-gal-count');
    let page=0, t;
    function render(){
      const a=page*per+1, b=Math.min(a+per-1,imgs.length);
      const span = a===b ? String(a) : a+'–'+b;
      count.textContent=(a===b?wort('Screenshot ','Bild ','Captura '):wort('Screenshots ','Bilder ','Capturas '))+span+wort(' of ',' von ',' de ')+imgs.length;
      prev.disabled=page===0; next.disabled=page===pagesN-1;
    }
    // Ziel einer Seite: bei zwei Geraeten die linke Kante des ersten Bildes, bei einem Geraet
    // (Apple Watch am Handy) so, dass das Bild in der Mitte der Galerie steht.
    function target(p){
      const im=imgs[p*per];
      return per===1 ? im.offsetLeft-(gal.clientWidth-im.offsetWidth)/2 : im.offsetLeft;
    }
    function go(p){
      page=Math.max(0,Math.min(pagesN-1,p));
      gal.scrollTo({left:target(page), behavior:reducedMotion()?'auto':'smooth'});
      render();
    }
    // Aendert sich die Breite (Fenster verkleinern, Handy drehen), bleibt die Scrollposition sonst
    // stehen und das aktuelle Bild rutscht aus der Mitte. Ohne Animation neu ausrichten.
    if('ResizeObserver' in window){
      new ResizeObserver(()=>{ if(gal.scrollWidth>gal.clientWidth) gal.scrollTo({left:target(page),behavior:'auto'}); }).observe(gal);
    }
    prev.addEventListener('click',()=>go(page-1));
    next.addEventListener('click',()=>go(page+1));
    gal.addEventListener('scroll',()=>{
      clearTimeout(t);
      t=setTimeout(()=>{
        const step=gal.clientWidth+parseFloat(getComputedStyle(gal).columnGap||0);
        const p=Math.round(gal.scrollLeft/step);
        if(p!==page){ page=p; render(); }
      },80);
    },{passive:true});
    return {render};
  }
  // ShutterLife purchase steps on the phone: a switch above the band, one whole step per view
  document.querySelectorAll('.ad-kauf ul').forEach(ul=>{
    const li=[...ul.children], wahl=document.createElement('div');
    wahl.className='ad-kauf-wahl'; wahl.setAttribute('role','group'); wahl.setAttribute('aria-label',ul.parentElement.querySelector('h3').textContent);
    const kn=li.map(l=>{ const b=document.createElement('button'); b.type='button'; b.textContent=l.dataset.kurz;
      b.addEventListener('click',()=>ul.scrollTo({left:l.offsetLeft-li[0].offsetLeft,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})); wahl.append(b); return b; });
    const stand=()=>{ const i=Math.min(li.length-1,Math.round(ul.scrollLeft/(ul.clientWidth+20))); kn.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j))); };
    ul.addEventListener('scroll',stand,{passive:true}); stand(); ul.before(wahl);
  });
  const adGals=[...document.querySelectorAll('.ad-gal-box')].map(makeGal).filter(Boolean);

  /* Grossansicht der Galerie (Owner 16.11.2026: am Monitor sind die Bilder zu klein). Nur ab 561 px, also Rechner
     und iPad; am Handy fuellen die Bilder schon die Breite und Wischen blaettert. Klick oder Enter oeffnet das Bild
     ueber der abgedunkelten Seite, Pfeile und Pfeiltasten blaettern innerhalb desselben Kastens, Esc, Schliessen
     oder Klick daneben schliesst. data-gross am Bild: groessere Datei, geladen erst beim Oeffnen; bis sie da ist,
     steht das kleine Bild. */
  (function(){
    const boxen=[...document.querySelectorAll('.ad-gal, .ad-kauf ul')]; if(!boxen.length) return;
    const breit=matchMedia('(min-width:561px)');
    const T=wort({label:'Enlarged screenshot', zu:'Close', vor:'Next screenshot', zurueck:'Previous screenshot', von:' of ', tipp:'Click to enlarge'},
                 {label:'Bild vergrößert', zu:'Schließen', vor:'Nächstes Bild', zurueck:'Vorheriges Bild', von:' von ', tipp:'Zum Vergrößern klicken'},
                 {label:'Captura ampliada', zu:'Cerrar', vor:'Captura siguiente', zurueck:'Captura anterior', von:' de ', tipp:'Haz clic para ampliar'});
    const pfeil=d=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
    const dlg=document.createElement('div');
    dlg.className='lupe'; dlg.hidden=true; dlg.setAttribute('role','dialog'); dlg.setAttribute('aria-modal','true'); dlg.setAttribute('aria-label',T.label);
    dlg.innerHTML='<button type="button" class="lupe-zu">'+T.zu+'</button>'+
      '<button type="button" class="lupe-btn lupe-zurueck" aria-label="'+T.zurueck+'">'+pfeil('M15 5l-7 7 7 7')+'</button>'+
      '<figure class="lupe-fig"><img class="lupe-bild" alt=""><figcaption class="lupe-zahl" aria-live="polite"></figcaption></figure>'+
      '<button type="button" class="lupe-btn lupe-vor" aria-label="'+T.vor+'">'+pfeil('M9 5l7 7-7 7')+'</button>';
    document.body.appendChild(dlg);
    const bild=dlg.querySelector('.lupe-bild'), zahl=dlg.querySelector('.lupe-zahl'), zu=dlg.querySelector('.lupe-zu'),
          zurueck=dlg.querySelector('.lupe-zurueck'), vor=dlg.querySelector('.lupe-vor');
    let reihe=[], i=0, ausloeser=null, laden=0;
    function zeigen(){
      const q=reihe[i], gross=q.dataset.gross, nr=++laden;
      bild.src=q.currentSrc||q.src; bild.alt=q.alt;
      if(gross){ const g=new Image(); g.onload=()=>{ if(nr===laden) bild.src=gross; }; g.src=gross; }
      zahl.textContent=(i+1)+T.von+reihe.length;
      const eins=reihe.length<2; zurueck.hidden=eins; vor.hidden=eins;
    }
    function oeffnen(q){
      reihe=[...q.closest('.ad-gal, .ad-kauf ul').querySelectorAll('img')]; i=reihe.indexOf(q); ausloeser=q;
      dlg.hidden=false; document.documentElement.classList.add('lupe-offen'); zeigen(); zu.focus();
    }
    function schliessen(){
      dlg.hidden=true; document.documentElement.classList.remove('lupe-offen'); laden++; bild.removeAttribute('src');
      if(ausloeser) ausloeser.focus();
    }
    function blaettern(d){ i=(i+d+reihe.length)%reihe.length; zeigen(); }
    // Bilder nur im breiten Layout als Knopf auszeichnen; am Handy bleiben sie reine Bilder
    function auszeichnen(){
      const an=breit.matches;
      boxen.forEach(g=>g.querySelectorAll('img').forEach(q=>{
        if(an){ q.setAttribute('role','button'); q.tabIndex=0; q.setAttribute('aria-haspopup','dialog'); q.title=T.tipp; q.classList.add('lupe-ziel'); }
        else { q.removeAttribute('role'); q.removeAttribute('tabindex'); q.removeAttribute('aria-haspopup'); q.removeAttribute('title'); q.classList.remove('lupe-ziel'); }
      }));
      if(!an && !dlg.hidden) schliessen();
    }
    auszeichnen(); beiAenderung(breit, auszeichnen);
    boxen.forEach(g=>{
      g.addEventListener('click',e=>{ const q=e.target.closest('img'); if(q && breit.matches) oeffnen(q); });
      g.addEventListener('keydown',e=>{ const q=e.target.closest('img');
        if(q && breit.matches && (e.key==='Enter' || e.key===' ')){ e.preventDefault(); oeffnen(q); } });
    });
    zu.addEventListener('click',schliessen);
    zurueck.addEventListener('click',()=>blaettern(-1));
    vor.addEventListener('click',()=>blaettern(1));
    dlg.addEventListener('click',e=>{ if(e.target===dlg || e.target.classList.contains('lupe-fig')) schliessen(); });
    document.addEventListener('keydown',e=>{
      if(dlg.hidden) return;
      if(e.key==='Escape'){ e.preventDefault(); schliessen(); }
      else if(e.key==='ArrowRight' && reihe.length>1){ e.preventDefault(); blaettern(1); }
      else if(e.key==='ArrowLeft' && reihe.length>1){ e.preventDefault(); blaettern(-1); }
      else if(e.key==='Tab'){ // Fokus bleibt im Fenster
        const f=[zu,zurueck,vor].filter(b=>!b.hidden), k=f.indexOf(document.activeElement);
        if(e.shiftKey && k<=0){ e.preventDefault(); f[f.length-1].focus(); }
        else if(!e.shiftKey && k===f.length-1){ e.preventDefault(); f[0].focus(); } }
    });
  })();

  function setHdr(){ const h=document.querySelector('header'); if(!h) return; const r=document.documentElement.style;
    r.setProperty('--hdr',h.offsetHeight+'px'); r.setProperty('--hdr-sicht',(h.classList.contains('weg')?0:h.offsetHeight)+'px'); }
  const handy=matchMedia('(max-width:640px)');
  setHdr(); addEventListener('resize',setHdr);

  /* Rechts-Reiter (Datenschutz, Support, Hinweise, Impressum): der Kopf der App bleibt wie auf der Uebersicht, damit der
     Text trotzdem sofort sichtbar ist, rollt die Seite die Reiterleiste direkt unter die Kopfzeile, auch beim direkten
     Aufruf aus der App. Der Titel bekommt den Fokus, damit Screenreader dort weiterlesen.
     instant: html scrollt sonst weich, der Text stuende kurz ausserhalb. */
  function zumDokument(view){
    const panel=document.querySelector('.ad-panel[data-view="'+view+'"]'); if(!panel) return;
    const art=panel.closest('.ad-page'), anchor=art.querySelector('.ad-tabs-anchor'), tabsNav=art.querySelector('.ad-tabs');
    if(handy.matches){
      // Handy: Kopf weg, Reiter aus dem Bild, der Titel steht rund 16 px unter der schmalen Zeile (50 px)
      const ziel=Math.max(0, tabsNav.getBoundingClientRect().bottom + window.scrollY - 18);
      window.scrollTo({top:ziel, behavior:'instant'}); if(kopf) kopfWeg(true, ziel);
    } else {
      const abstandOben=parseFloat(getComputedStyle(tabsNav).marginTop)||0;
      window.scrollTo({top: anchor.getBoundingClientRect().top + abstandOben + window.scrollY - document.querySelector('header').offsetHeight, behavior:'instant'});
    }
    const titel=panel.querySelector('.ad-doc-title'); if(titel) titel.focus({preventScroll:true});
  }

  /* Reiterleiste: weiche Kante rechts, solange rechts noch Reiter verborgen sind */
  function tabsEdge(){
    document.querySelectorAll('nav.ad-tabs').forEach(n=>n.classList.toggle('more', n.scrollWidth - n.clientWidth - n.scrollLeft > 4));
  }
  document.querySelectorAll('nav.ad-tabs').forEach(n=>n.addEventListener('scroll',tabsEdge,{passive:true}));
  /* Angedockt oder nicht: entscheidet, ob die Leiste ihre Flaeche zeigt. Gemessen am Anker ueber der Leiste. */
  const tabPaare=[...document.querySelectorAll('.ad-tabs-anchor')].map(a=>[a, a.nextElementSibling]).filter(([,n])=>n&&n.classList.contains('ad-tabs'));
  let tabsGeplant=false;
  function tabsPruefen(){
    tabsGeplant=false;
    if(!tabPaare.length) return;
    const hdr=document.querySelector('header').offsetHeight;
    tabPaare.forEach(([anker,nav])=>{
      const sichtbar=nav.offsetParent!==null;
      nav.classList.toggle('gedockt', sichtbar && !handy.matches && anker.getBoundingClientRect().top <= hdr + 1);
      const mini=anker.previousElementSibling;
      if(mini && mini.classList.contains('ad-mini')){
        const oben=document.querySelector('header').classList.contains('weg')?0:hdr;
        const an=sichtbar && handy.matches && nav.getBoundingClientRect().bottom <= oben + 51;  // Reiter ganz unter der 50-px-Zeile
        mini.classList.toggle('an',an); if(!an) miniZu(mini);
      }
    });
  }
  if(tabPaare.length){
    addEventListener('scroll',()=>{ if(!tabsGeplant){ tabsGeplant=true; requestAnimationFrame(tabsPruefen); } },{passive:true});
    addEventListener('resize',tabsPruefen); addEventListener('load',tabsPruefen); tabsPruefen();
  }
  addEventListener('resize',tabsEdge);

  /* Handy: Kopf weicht beim Runterscrollen, ein Stueck hoch holt ihn sofort zurueck (wie Safari). Tastaturfokus
     im Kopf holt ihn ebenfalls zurueck. Ab 641 px bleibt er fest. */
  const kopf=document.querySelector('header'), menuBtn=kopf && kopf.querySelector('.nav-menu');
  let kopfY=window.scrollY;
  function kopfWeg(w, y){
    if(typeof y==='number') kopfY=y;
    if(kopf.classList.contains('weg')===w){ return; }
    kopf.classList.toggle('weg',w); setHdr(); tabsPruefen();
  }
  /* Menue-Knopf im Kopf: Apps, Kontakt, Darstellung */
  function kopfMenu(o){ kopf.classList.toggle('menu-offen',o); if(menuBtn) menuBtn.setAttribute('aria-expanded',o?'true':'false'); setHdr(); }
  if(kopf){
    addEventListener('scroll',()=>{
      const y=window.scrollY, d=y-kopfY; kopfY=y;
      if(!handy.matches || kopf.classList.contains('menu-offen')){ kopfWeg(false); return; }
      if(y<=kopf.offsetHeight) kopfWeg(false); else if(d>6) kopfWeg(true); else if(d<-6) kopfWeg(false);
    },{passive:true});
    kopf.addEventListener('focusin',()=>kopfWeg(false));
    beiAenderung(handy, ()=>{ kopfWeg(false); kopfMenu(false); });
    if(menuBtn){
      menuBtn.addEventListener('click',()=>kopfMenu(!kopf.classList.contains('menu-offen')));
      kopf.querySelectorAll('.links a').forEach(a=>a.addEventListener('click',()=>kopfMenu(false)));
      schliessenVonAussen(kopf, ()=>kopf.classList.contains('menu-offen'), ()=>kopfMenu(false), menuBtn);
    }
  }

  /* Auswahl in der schmalen Zeile */
  function miniSet(m,o){ const b=m.querySelector('.ad-mini-btn'), l=m.querySelector('.ad-mini-menu');
    b.setAttribute('aria-expanded',o?'true':'false'); l.hidden=!o; }
  function miniZu(m){ if(m.querySelector('.ad-mini-btn').getAttribute('aria-expanded')==='true') miniSet(m,false); }
  if(kopf) document.querySelectorAll('.ad-mini').forEach(m=>{
    const b=m.querySelector('.ad-mini-btn');
    b.addEventListener('click',()=>miniSet(m, b.getAttribute('aria-expanded')!=='true'));
    m.querySelectorAll('.ad-mini-menu a').forEach(a=>a.addEventListener('click',()=>miniSet(m,false)));
    schliessenVonAussen(m, ()=>b.getAttribute('aria-expanded')==='true', ()=>miniZu(m), b);
  });

  /* QR: Klick oeffnet/schliesst, Esc und Klick daneben schliessen */
  (function(){
    const w=document.querySelector('.ad-qr-wrap'); if(!w) return;
    const b=w.querySelector('.ad-qr');
    const set=o=>{ w.classList.toggle('open',o); b.setAttribute('aria-expanded',o?'true':'false'); };
    b.addEventListener('click',()=>set(!w.classList.contains('open')));
    schliessenVonAussen(w, ()=>w.classList.contains('open'), ()=>set(false), b);
  })();

  /* Skip-Link: springt zum Inhalt, ohne die Hash-Route zu veraendern */
  document.querySelectorAll('[data-skip]').forEach(a=>a.addEventListener('click',e=>{
    e.preventDefault(); const m=document.getElementById('main-content'); if(m) m.focus();
  }));


  /* Jede Adresse ist eine eigene Datei. Der Reiter einer App-Seite steht am <body> (data-view), die Sprache an <html lang>;
     DE/EN sind Links auf die Nachbardatei. */
  const view=document.body.dataset.view;
  if(view && view!=='overview') zumDokument(view);

  // Cmd-, Strg-, Umschalt- oder Mittelklick: neuer Tab oder Fenster, der Browser macht das selbst
  const eigenerKlick=e=>e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey;

  // „Zu den Apps" auf der Startseite: weich scrollen statt springen
  document.querySelectorAll('[data-scroll]').forEach(a=>a.addEventListener('click',e=>{
    const el=document.getElementById('apps'); if(!el || eigenerKlick(e)) return;
    e.preventDefault();
    el.scrollIntoView({behavior:reducedMotion()?'auto':'smooth'});
    // Fokus mitnehmen, sonst springt das naechste Tab zurueck in den Hero ([tabindex="-1"]:focus ist ohne Rahmen)
    el.setAttribute('tabindex','-1'); el.focus({preventScroll:true});
  }));

  // Kontakt: der Knopf traegt den Betreff, sonst passiert hier nichts mehr.
  const SUBJ={de:'Hallo Casy Studio',en:'Hello Casy Studio',es:'Hola, Casy Studio'};
  const mailDirect=document.getElementById('mailto-direct');
  if(mailDirect) mailDirect.addEventListener('click',function(){
    this.href='mailto:'+MAIL+'?subject='+encodeURIComponent(SUBJ[lang]);
  });

  /* Sprachwahl merken (localStorage casy_lang, steht so in der Datenschutzerklaerung Abschnitt 6).
     Das Umleiten beim Laden macht casy-kopf.js, bevor die Seite zeichnet. Beim Wechsel bleibt die Scrollposition,
     damit die Seite nicht springt: sie reist im Adressanker mit (#y=…) und wird hier wieder eingenommen. */
  document.querySelectorAll('.lang-menu').forEach(d=>{
    const knopf=d.querySelector('summary');
    schliessenVonAussen(d, ()=>d.open, ()=>{ d.open=false; }, knopf);
  });
  /* Hinweis statt Umleitung: Hat die Browsersprache eine eigene Fassung dieser Seite und hat noch niemand
     selbst gewaehlt, steht oben eine schmale Zeile. Wegklicken merkt die Sprache dieser Seite als Wahl. */
  (function(){
    const seite=document.documentElement.lang;
    let gewaehlt=null; try{ gewaehlt=localStorage.getItem('casy_lang'); }catch(e){ return; }
    if(gewaehlt) return;
    const nav=((navigator.languages&&navigator.languages[0])||navigator.language||'').slice(0,2).toLowerCase();
    if(!nav || nav===seite || nav==='de') return;   // Deutsch leitet casy-kopf.js wie bisher selbst um
    const ziel=document.querySelector('.lang-menu a[lang="'+nav+'"]'); if(!ziel) return;
    const TXT={es:['Esta página también está en español.','Ver en español','Cerrar'],
               en:['This page is also available in English.','View in English','Close']}[nav];
    if(!TXT) return;
    const z=document.createElement('div'); z.className='sprach-tipp'; z.lang=nav;
    z.innerHTML='<span></span><a></a><button type="button">&times;</button>';
    z.querySelector('span').textContent=TXT[0];
    const a=z.querySelector('a'); a.textContent=TXT[1]; a.href=ziel.getAttribute('href'); a.hreflang=nav;
    a.addEventListener('click',()=>{ try{ localStorage.setItem('casy_lang',nav); }catch(e){} });
    const b=z.querySelector('button'); b.setAttribute('aria-label',TXT[2]);
    b.addEventListener('click',()=>{ try{ localStorage.setItem('casy_lang',seite); }catch(e){} z.remove(); });
    document.body.insertBefore(z,document.body.firstChild);
  })();
  document.querySelectorAll('.lang-menu a').forEach(a=>a.addEventListener('click',e=>{
    try{ localStorage.setItem('casy_lang', a.getAttribute('lang')); }catch(err){}
    if(window.scrollY>0 && !location.hash && !eigenerKlick(e)){ e.preventDefault(); location.href=a.getAttribute('href')+'#y='+Math.round(window.scrollY); }
  }));
  (function(){
    const m=location.hash.match(/^#y=(\d+)$/); if(!m) return;
    history.replaceState(null,'',location.origin+location.pathname+location.search);  // mit Herkunft: ein Pfad mit // wirft sonst SecurityError
    const go=()=>window.scrollTo({top:+m[1],behavior:'instant'});
    go(); addEventListener('load',go,{once:true});
  })();

  adGals.forEach(g=>g.render()); tabsEdge();

  /* ===================== Suche =====================
     Kein externer Dienst, nichts verlaesst das Geraet. Der Index entsteht beim Oeffnen aus der Seite selbst (also immer in der
     eingestellten Sprache). Dazu kommen gepflegte Umschreibungen (UMSCHR): so fragen Leute, die die Fachwoerter nicht kennen.
     Schluessel ist die DEUTSCHE Ueberschrift; die englische Fassung findet ihre Umschreibungen ueber dieselbe Position.
     Rechtstexte nur mit Ueberschriften, damit „Kamera" zuerst in der Hilfe landet und nicht in der Datenschutzerklaerung.
     Neue Frage in Support oder Uebersicht? Hier eine Zeile ergaenzen. */
  const UMSCHR={
    'APP:ShutterLife':'voraussetzungen welches iphone ipad mac requirements auslösezähler auslösungen wie oft ausgelöst wie viele fotos bilder gemacht kamera alter wie alt ist meine kamera gebrauchte kamera kaufen verkaufen verschleiß verschluss shutter count shutter counter how many shots camera age used camera',
    'APP:SQNZ':'sequence lite intervall timer intervalltimer workout training sport tabata hiit fitness stoppuhr countdown boxen zirkeltraining interval timer circuit boxing',
    'Welche Kameras werden unterstützt?':'kamera liste modelle geht meine kamera funktioniert mit meiner kamera canon nikon sony fujifilm fuji pentax leica ricoh unterstützte kameras kompatibel supported cameras which cameras compatible does my camera work',
    'Warum zeigt meine Kamera keinen Auslösezähler?':'kamera wird nicht erkannt camera not recognized not detected no shutter count erkennt meine kamera nicht kein wert keine zahl zeigt nichts an funktioniert nicht klappt nicht leer nicht auslesbar spiegelreflex dslr smartphone handy kompaktkamera no count shows nothing not working does not work',
    'Wie genau ist der Auslösezähler?':'stimmt der wert richtig genauigkeit falsch zu hoch zu niedrig zuverlässig vertrauen hdr firmware zurückgesetzt accurate wrong number reliable',
    'Welche Dateiformate werden unterstützt?':'raw jpeg jpg heic heif cr2 cr3 nef arw raf pef dng dateityp welche dateien format file type file formats',
    'Braucht ShutterLife eine Internetverbindung?':'offline ohne internet wlan netz mobile daten hochladen server upload wifi',
    'Was bedeutet „Bearbeitungssoftware in der Datei vermerkt“?':'fehlermeldung meldung bearbeitetes bild erkannt bearbeitet software lightroom photoshop exportiert foto geht nicht whatsapp messenger original exif fehlt error message edited image',
    'Was prüft die Kaufprüfung?':'kaufprüfung mehrere fotos vergleichen gleiches modell gleiche seriennummer gleiche kamera verkäufer gebraucht kaufen betrug echt bis zu 20 fotos purchase check compare several photos same camera serial number seller genuine',
    'Wie lösche ich meinen Messverlauf?':'verlauf löschen historie entfernen alle löschen messungen weg delete history clear',
    'Wie kann ich helfen, die App zu verbessern?':'datenspende daten spenden feedback rückmeldung vorschlag verbessern mithelfen fehler melden bug melden data donation help improve',
    'Vor dem Kauf prüfen':'vor dem kauf welche kamera geht vorher testen ausprobieren gebrauchte kamera kaufen before buying check first',
    'Deine Kamera fehlt?':'kamera wird nicht erkannt kamera nicht dabei nicht unterstützt fehlt neue kamera hinzufügen foto schicken einsenden firmware camera missing not supported add my camera',
    'So kommen die Fotos in die App':'anleitung wie benutze ich bedienung erste schritte foto importieren öffnen teilen menü ordner whatsapp original how to use import photo share sheet folder',
    'Mehrere Fotos auf einmal prüfen':'kaufprüfung mehrere fotos verkäufer gebraucht kaufen passen zusammen seriennummer betrug bearbeitet purchase check several photos seller fit together',
    'Ergebnis teilen':'ergebniskarte teilen pdf bericht verkaufen seriennummer maskiert result card share pdf report sell',
    'Jede Kamera auf einer Seite':'kameraseite kurve verlauf zuwachs kamera benennen hell dunkel design camera page chart history light dark',
    'Zählerstand und Prüfschwelle':'schwelle prozent lebensdauer wie lange hält der verschluss hersteller angabe ausfall kaputt verschleiß percentage lifespan rated shutter life',
    'Sorgfältig getestet':'getestet zuverlässig seriennummer fälschung manipuliert echt tested genuine serial number',
    'Datenschutz von Grund auf':'privat daten sicher tracking was passiert mit meinen fotos privacy',
    'Hilf mit, ShutterLife besser zu machen':'datenspende daten spenden feedback rückmeldung verbessern mithelfen data donation help improve',
    'Hilf mit, SQNZ besser zu machen':'datenspende daten spenden feedback rückmeldung verbessern mithelfen data donation help improve',
    'Wie erstelle ich einen Timer?':'neuer timer anlegen erstellen plus hinzufügen eigenen timer bauen create new timer add',
    'Wie funktioniert die KI-Hilfe beim Erstellen?':'ki chatgpt claude künstliche intelligenz text beschreiben automatisch erstellen ai',
    'Wie sind die Ansagen der KI-Stimme gekennzeichnet?':'ki stimme kennzeichnung gekennzeichnet markiert künstlich erzeugt synthetisch wav metadaten ai act transparenz hörproben ai voice labeled marked synthetic speech generated metadata',
    'Wie synchronisiere ich mit der Apple Watch?':'uhr watch verbinden koppeln abgleichen sync synchronisieren smartwatch erscheint nicht auf der uhr',
    'Pausiert der Timer automatisch bei einem Anruf?':'anruf telefon klingelt telefonat unterbrochen phone call pause',
    'Wie teile ich einen Timer oder Flow?':'teilen verschicken senden freunde weitergeben datei sqtimer sqflow flow share send',
    'Wie stelle ich meinen Kauf wieder her?':'gekauft premium weg verloren neues iphone handy gewechselt wiederherstellen restore purchase bezahlt',
    'Ist Premium ein Abo?':'abo abonnement kündigen kosten preis monatlich einmal bezahlen subscription price cancel',
    'Wie lösche ich meine Daten?':'daten löschen zurücksetzen alles weg entfernen reset delete data',
    'Braucht SQNZ eine Internetverbindung?':'offline ohne internet wlan netz flugmodus wifi',
    'Was ist auf dem iPad anders?':'ipad tablet läuft auf dem ipad unterschied vibration watch ohne iphone ipad different tablet',
    'Fehlt auf älteren Geräten etwas?':'welches iphone läuft auf meinem iphone geht mein iphone voraussetzungen kompatibel iphone 8 iphone 11 iphone se which iphone requirements compatible altes iphone alte uhr ältere geräte doppeltippen funktioniert nicht series old device double tap',
    'Kostenlos und Premium':'kostenlos gratis preis kosten was ist frei premium unterschied free price',
    'Timer selbst bauen':'intervalle runden pausen eigene timer vorlagen tabata custom intervals rounds',
    'Flows':'mehrere timer hintereinander kombinieren verketten ablauf programm chain',
    'Ton, Sprache, Haptik':'ton sound vibration sprachansage stimme ansage piepton lautstärke leise voice',
    'Auch bei gesperrtem Bildschirm':'sperrbildschirm hintergrund display aus gesperrt live aktivität widget lock screen background',
    'Apple Watch':'uhr watch handgelenk smartwatch',
    'Statistik':'statistik verlauf streak rekorde auswertung fortschritt history stats progress',
    'Timer aus Text erstellen':'ki chatgpt claude text beschreiben ai',
    'Apple Health, wenn du willst':'health gesundheit app kalorien training speichern fitness',
    'Datenschutz':'privat daten tracking privacy',
    'Gesundheitshinweis':'medizin arzt gesundheit risiko warnung health warning',
    'DOC:datenschutz':'datenschutzerklärung privacy policy dsgvo gdpr was speichert ihr daten',
    'DOC:support':'hilfe kontakt problem frage fragen help contact faq',
    'DOC:hinweise':'nutzungsbedingungen agb bedingungen regeln terms of use terms',
    'DOC:impressum':'impressum anbieter adresse legal notice imprint',
    'HOME:kontakt':'kontakt email mail schreiben erreichen frage stellen contact email reach',
    'HOME:ueber':'über uns wer seid ihr wer steckt dahinter studio about us who',
    'HOME:apps':'alle apps übersicht welche apps all apps',
    'HOME:datenschutz':'datenschutz website cookies privacy website',
    'HOME:impressum':'impressum anbieter adresse wer steckt dahinter legal notice imprint'
  };
  const SUCH_TXT={
    de:{label:'Suche',ph:'Wonach suchst du?',zu:'Schließen',start:'Beschreib einfach, was du suchst. Zum Beispiel:',
        bsp:['Wie oft hat meine Kamera ausgelöst?','Kamera wird nicht erkannt','Kauf wiederherstellen','Timer auf der Uhr'],
        nix:'Dazu haben wir nichts gefunden.',nix2:'Versuch es mit anderen Worten, oder frag uns direkt. Wir antworten persönlich.',frag:'Frag uns direkt',lade:'Suche wird vorbereitet …',
        treffer:n=>n===1?'1 Treffer':n+' Treffer',ov:'Übersicht',support:'Support',datenschutz:'Datenschutz',hinweise:'Hinweise zur App',impressum:'Impressum',
        web:'Website',betreff:'Frage von casystudio.com',body:q=>'Ich habe auf der Website gesucht nach: '+q+'\n\n'},
    en:{label:'Search',ph:'What are you looking for?',zu:'Close',start:'Just describe what you are looking for. For example:',
        bsp:['How many shots has my camera taken?','Camera not recognized','Restore purchase','Timer on the watch'],
        nix:'We found nothing for that.',nix2:'Try other words, or ask us directly. We answer personally.',frag:'Ask us directly',lade:'Preparing search …',
        treffer:n=>n===1?'1 result':n+' results',ov:'Overview',support:'Support',datenschutz:'Privacy',hinweise:'App Notes',impressum:'Legal Notice',
        web:'Website',betreff:'Question from casystudio.com',body:q=>'I searched the website for: '+q+'\n\n'},
    es:{label:'Buscar',ph:'¿Qué estás buscando?',zu:'Cerrar',start:'Describe simplemente lo que buscas. Por ejemplo:',
        bsp:['¿Cuántos disparos tiene mi cámara?','No reconoce mi cámara','Restaurar compra','Temporizador en el reloj'],
        nix:'No hemos encontrado nada sobre eso.',nix2:'Prueba con otras palabras o pregúntanos directamente. Respondemos personalmente, en inglés o alemán.',frag:'Pregúntanos',lade:'Preparando la búsqueda …',
        treffer:n=>n===1?'1 resultado':n+' resultados',ov:'Resumen',support:'Soporte',datenschutz:'Privacidad',hinweise:'Notas de la app',impressum:'Aviso legal',
        web:'Sitio web',betreff:'Pregunta desde casystudio.com',body:q=>'He buscado en el sitio web: '+q+'\n\n'}
  };
  // Spanische Umschreibungen, Schluessel wie oben die deutsche Ueberschrift; auf spanischen Seiten zusaetzlich zu UMSCHR
  const UMSCHR_ES={
    'APP:ShutterLife':'requisitos numero de disparos contador obturador obturaciones cuantas fotos ha hecho camara usada segunda mano comprar vender desgaste',
    'APP:SQNZ':'temporizador intervalos cronometro entrenamiento gimnasio boxeo circuito tabata cuenta atras',
    'Welche Kameras werden unterstützt?':'lista de camaras modelos funciona con mi camara compatible compatibles',
    'Warum zeigt meine Kamera keinen Auslösezähler?':'no reconoce mi camara no detecta no aparece numero no funciona no muestra nada movil reflex',
    'Wie genau ist der Auslösezähler?':'exacto fiable precision valor incorrecto',
    'Welche Dateiformate werden unterstützt?':'formatos archivo raw jpeg',
    'Braucht ShutterLife eine Internetverbindung?':'sin conexion internet wifi subir servidor',
    'Was bedeutet „Bearbeitungssoftware in der Datei vermerkt“?':'mensaje error foto editada lightroom photoshop whatsapp original',
    'Was prüft die Kaufprüfung?':'revision de compra comparar varias fotos vendedor estafa segunda mano numero de serie',
    'Wie lösche ich meinen Messverlauf?':'borrar historial eliminar lecturas',
    'Deine Kamera fehlt?':'no reconoce mi camara falta anadir enviar fotos firmware',
    'So kommen die Fotos in die App':'como se usa importar abrir compartir fotos instrucciones primeros pasos',
    'Wie erstelle ich einen Timer?':'crear nuevo temporizador anadir',
    'Wie funktioniert die KI-Hilfe beim Erstellen?':'ia inteligencia artificial chatgpt claude texto',
    'Wie synchronisiere ich mit der Apple Watch?':'reloj conectar sincronizar enlazar temporizador en el reloj',
    'Pausiert der Timer automatisch bei einem Anruf?':'llamada telefono suena interrumpir',
    'Wie teile ich einen Timer oder Flow?':'compartir enviar amigos archivo',
    'Wie stelle ich meinen Kauf wieder her?':'restaurar compra premium perdido iphone nuevo pagado',
    'Ist Premium ein Abo?':'suscripcion precio coste pagar cancelar mensual',
    'Wie lösche ich meine Daten?':'borrar datos restablecer eliminar todo',
    'Braucht SQNZ eine Internetverbindung?':'sin conexion internet wifi modo avion',
    'Fehlt auf älteren Geräten etwas?':'que iphone necesito requisitos compatible antiguo viejo',
    'Kostenlos und Premium':'gratis precio coste que incluye diferencia',
    'Ton, Sprache, Haptik':'sonido voz vibracion volumen avisos',
    'Auch bei gesperrtem Bildschirm':'pantalla bloqueada segundo plano widget',
    'Apple Watch':'reloj muneca',
    'DOC:datenschutz':'politica de privacidad rgpd datos',
    'DOC:support':'ayuda contacto problema preguntas',
    'DOC:hinweise':'condiciones de uso terminos',
    'DOC:impressum':'aviso legal direccion proveedor',
    'HOME:kontakt':'contacto correo escribir',
    'HOME:ueber':'quienes sois sobre nosotros estudio',
    'HOME:datenschutz':'privacidad sitio web cookies',
    'HOME:impressum':'aviso legal direccion proveedor'
  };
  // Durch suchNorm wie die Anfrage selbst, sonst greifen Woerter wie „does" (wird zu „dos") nie
  const STOPP=new Set(suchNorm('der die das den dem des ein eine einen einem einer eines und oder aber ist sind war bin bist wie was wo wann warum wieso weshalb welche welcher welches '+
    'ich mein meine meinen meinem meiner mir mich du dein deine dir dich es er sie wir ihr man kann konnen muss soll will mit von vom zu zum zur im in ins auf fur '+
    'bei nicht kein keine keinen noch schon auch nur mal denn dass bitte gibt geht hat habe haben hast wird werden wurde so da dann als am an aus uber um wenn ob sich hier '+
    'the a an is are was be how what where why when which i my me mine do does did can could to of in on for with and or not no it its you your we our this that there have has '+
    'el la los las un una unos unas de del y o que como donde cuando cual cuales es son mi mis tu tus su yo me te se lo le en con por para sin al a hay tiene tengo puedo puede').split(' '));
  function suchNorm(t){
    return (t||'').toLowerCase().replace(/ä|ae/g,'a').replace(/ö|oe/g,'o').replace(/ü|ue/g,'u').replace(/ß/g,'ss')
      .normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  }
  function suchStamm(w){
    if(w.length>5){ for(const e of ['ungen','ung','en','er','es','e','n','s']){ if(w.endsWith(e) && w.length-e.length>=4) return w.slice(0,-e.length); } }
    return w;
  }
  function suchWoerter(t, stopp){ return suchNorm(t).split(' ').filter(w=>w && (!stopp || !STOPP.has(w))).map(suchStamm); }
  function abstand(a,b,max){ // Levenshtein mit Abbruch
    if(Math.abs(a.length-b.length)>max) return max+1;
    let v=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){ let prev=v[0], min=v[0]=i;
      for(let j=1;j<=b.length;j++){ const tmp=v[j]; v[j]=Math.min(v[j]+1,v[j-1]+1,prev+(a[i-1]===b[j-1]?0:1)); prev=tmp; if(v[j]<min) min=v[j]; }
      if(min>max) return max+1; }
    return v[b.length];
  }
  function passt(q,t){
    if(q===t) return 1;
    if(q.length>=4 && t.startsWith(q)) return .85;
    if(t.length>=4 && q.startsWith(t) && t.length>=q.length*.7) return .75;
    if(q.length>=4 && t.includes(q)) return .7;           // Wortteile: „zahler" in „auslosezahler"
    if(q.length>=4){ const d=abstand(q,t,q.length>=7?2:1); if(d<=(q.length>=7?2:1)) return .65; } // Tippfehler
    return 0;
  }
  const suchText=el=>{ if(!el) return ''; const c=el.cloneNode(true); c.querySelectorAll('.soon-pill').forEach(x=>x.remove()); return c.textContent.trim(); };
  /* Jede Adresse ist eine eigene Datei. Beim ersten Oeffnen der Suche holt das Skript die
     Nachbarseiten derselben Website (fetch, gleicher Server, kein Dritter) und baut daraus den Index; so bleibt er
     immer auf dem Stand der Dateien, und es gibt keine zweite Liste, die man pflegen muss. Auf Englisch und Spanisch kommen die
     deutschen Seiten dazu, weil die Umschreibungen an den deutschen Ueberschriften haengen (gleiche Position). */
  const SEITEN=['/','/kontakt/','/datenschutz/','/impressum/',
    '/shutterlife/','/shutterlife/privacy/','/shutterlife/support/','/shutterlife/terms/','/shutterlife/impressum/',
    '/sequenz/','/sequenz/privacy/','/sequenz/support/','/sequenz/terms/','/sequenz/impressum/'];
  const APPBASIS={shutterlife:'/shutterlife/',sqnz:'/sequenz/'}, VIEWPFAD={overview:'',datenschutz:'privacy/',support:'support/',hinweise:'terms/',impressum:'impressum/'};
  const seiteUrl=(p,L)=>p+(L==='en'?'':L+'.html');
  const hierPfad=location.pathname.replace(/(index|de|es)\.html$/,'');
  function suchSammeln(doc, L){
    const X=SUCH_TXT[L], out=[], eigen=doc===document;
    const add=o=>{ o.text=(o.text||'').replace(/\s+/g,' ').trim(); if(!eigen) o.el=null; out.push(o); };
    const zu=(p,id)=>seiteUrl(p,L)+'#s='+encodeURIComponent(id);
    [['page-app','shutterlife','ShutterLife'],['page-sqnz','sqnz','SQNZ']].forEach(([pid,slug,name])=>{
      const pg=doc.getElementById(pid); if(!pg) return; const B=APPBASIS[slug];
      add({id:pid+'|app',key:'APP:'+name,ort:'App',titel:name,text:((pg.querySelector('.ad-claim')||{}).textContent||'')+' '+((pg.querySelector('.ad-desc')||{}).textContent||''),
        href:seiteUrl(B,L),el:pg.querySelector('.ad-name'),art:'app'});
      pg.querySelectorAll('.ad-panel[data-view="overview"] :is(.ad-sec, .ad-kauf)').forEach((sec,i)=>{ const h=sec.querySelector('h3'); if(!h) return; const id=pid+'|ov|'+i;
        add({id,ort:name+' · '+X.ov,titel:suchText(h),text:(sec.querySelector('p')||{}).textContent,href:zu(B,id),el:sec,art:'abschnitt'}); });
      ['datenschutz','support','hinweise','impressum'].forEach(v=>{
        const pan=pg.querySelector('.ad-panel[data-view="'+v+'"]'); if(!pan) return; const t=pan.querySelector('.ad-doc-title'), P=B+VIEWPFAD[v];
        add({id:pid+'|'+v,key:'DOC:'+v,ort:name,titel:t?suchText(t):X[v],text:'',href:seiteUrl(P,L),el:t,art:'seite'});
        if(v==='support') pan.querySelectorAll('.faq').forEach((f,i)=>{ const h=f.querySelector('h4'); if(!h) return; const id=pid+'|faq|'+i;
          add({id,ort:name+' · '+X.support,titel:suchText(h),text:[...f.querySelectorAll('p')].map(p=>p.textContent).join(' '),href:zu(P,id),el:f,art:'frage'}); });
        else pan.querySelectorAll('.ad-doc-body h3').forEach((h,i)=>{ const id=pid+'|'+v+'|'+i;
          add({id,ort:name+' · '+X[v],titel:suchText(h),text:'',href:zu(P,id),el:h,art:'recht'}); });
      });
    });
    const home=doc.getElementById('page-home');
    if(home){ const apps=doc.getElementById('apps'), band=home.querySelector('.about-band');
      if(apps) add({id:'home|apps',key:'HOME:apps',ort:X.web,titel:(apps.querySelector('h2')||{}).textContent||'Apps',text:'',href:seiteUrl('/',L)+'#apps',el:apps,art:'seite'});
      if(band) add({id:'home|ueber',key:'HOME:ueber',ort:X.web,titel:(band.querySelector('h3')||band.querySelector('.label')||{}).textContent,text:(band.querySelector('.band-text')||{}).textContent,href:zu('/','home|ueber'),el:band,art:'abschnitt'}); }
    const kon=doc.getElementById('page-contact');
    if(kon) add({id:'kontakt',key:'HOME:kontakt',ort:X.web,art:'kontakt',titel:(kon.querySelector('h1')||{}).textContent,text:(kon.querySelector('.c-card-h')||{}).textContent,href:seiteUrl('/kontakt/',L),el:kon.querySelector('h1')});
    [['page-privacy','datenschutz','/datenschutz/'],['page-impressum','impressum','/impressum/']].forEach(([pid,k,P])=>{ const pg=doc.getElementById(pid); if(!pg) return;
      add({id:pid,key:'HOME:'+k,ort:X.web,titel:(pg.querySelector('h1')||{}).textContent,text:'',href:seiteUrl(P,L),el:pg.querySelector('h1'),art:'seite'});
      pg.querySelectorAll('h2').forEach((x,i)=>{ const id=pid+'|'+i;
        add({id,ort:X.web+' · '+(pg.querySelector('h1')||{}).textContent,titel:x.textContent,text:'',href:zu(P,id),el:x,art:'recht'}); }); });
    return out;
  }
  function suchVorbereiten(out, suchDE){
    out.forEach(o=>{
      const de=suchDE&&suchDE[o.id], k=UMSCHR[o.key]?o.key:(de||o.titel||'').trim(), syn=(UMSCHR[k]||'')+(lang==='es'?' '+(UMSCHR_ES[k]||''):'');
      o.fT=suchWoerter(o.titel+' '+(de&&de!==o.titel?de:'')); o.fS=suchWoerter(syn); o.fB=suchWoerter(o.text); o.synN=suchNorm(syn);
    });
    return out;
  }
  // Alle Seiten einer Sprache; die offene Seite kommt aus dem DOM (dann kann ein Treffer direkt dorthin springen)
  function seitenLaden(L){
    return Promise.all(SEITEN.map(p=>{
      if(L===lang && p===hierPfad) return Promise.resolve(suchSammeln(document,L));
      return fetch(seiteUrl(p,L)).then(r=>r.ok?r.text():'').then(t=>t?suchSammeln(new DOMParser().parseFromString(t,'text/html'),L):[]).catch(()=>{ unvollstaendig=true; return []; });
    })).then(listen=>{ const seen=new Set(), out=[];
      listen.flat().forEach(o=>{ if(!seen.has(o.id)){ seen.add(o.id); out.push(o); } }); return out; });
  }
  let suchIndex=null, unvollstaendig=false;
  function suchIndexHolen(){
    if(!suchIndex) suchIndex=Promise.all([seitenLaden(lang), lang!=='de'?seitenLaden('de'):null]).then(([out,de])=>{
      if(unvollstaendig){ suchIndex=null; unvollstaendig=false; } // ohne Netz geladen: beim naechsten Oeffnen neu holen
      const suchDE={}; (de||out).forEach(o=>{ suchDE[o.id]=(o.titel||'').trim(); });
      return suchVorbereiten(out, suchDE);
    });
    return suchIndex;
  }
  // Treffer auf einer anderen Seite: dort ueber den Anker #s=<Position> ansteuern und kurz markieren
  function suchMarkieren(el){
    el.scrollIntoView({block:'start',behavior:'instant'});
    if(!el.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT)$/.test(el.tagName)) el.setAttribute('tabindex','-1');
    el.focus({preventScroll:true});
    el.classList.remove('such-treffer'); void el.offsetWidth; el.classList.add('such-treffer');
  }
  (function(){
    const m=location.hash.match(/^#s=(.+)$/); if(!m) return;
    let id; try{ id=decodeURIComponent(m[1]); }catch(e){ return; }
    history.replaceState(null,'',location.origin+location.pathname+location.search);
    const o=suchSammeln(document,lang).find(x=>x.id===id);
    if(o&&o.el){ const go=()=>suchMarkieren(o.el); go(); addEventListener('load',go,{once:true}); }
  })();
  function suchen(q, idx){
    const qw=suchWoerter(q,true); if(!qw.length) return [];
    const qn=suchNorm(q), GEW={frage:1.15,abschnitt:1.05,app:1.1,kontakt:1.25,seite:1,recht:.6};
    return idx.map(o=>{
      let sum=0, hits=0;
      qw.forEach(w=>{ let best=0;
        for(const [f,g] of [[o.fT,3],[o.fS,2.6],[o.fB,1]]){ for(const t of f){ const p=passt(w,t)*g; if(p>best) best=p; if(best>=3) break; } }
        if(best>0){ sum+=best; hits++; } });
      const deckung=hits/qw.length;
      if(!hits || (qw.length>=2 && deckung<.5)) return null;
      let score=sum*(.4+deckung)*(GEW[o.art]||1);
      if(qw.length>=2 && qn.length>=6 && (o.synN.includes(qn) || suchNorm(o.titel).includes(qn))) score+=3;
      return {o,score};
    }).filter(Boolean).sort((a,b)=>b.score-a.score).filter((r,i,a)=>r.score>=Math.max(1.2,a[0].score*.3)).slice(0,8).map(r=>r.o);
  }
  (function(){
    const dlg=document.getElementById('such'), feld=document.getElementById('such-feld'), liste=document.getElementById('such-liste'),
          status=document.getElementById('such-status'), zu=dlg.querySelector('.such-zu'), knopf=document.querySelector('.nav-such');
    let idx=[], treffer=[], ausloeser=null, timer=null;
    const X=()=>SUCH_TXT[lang];
    const esc=t=>(t||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    const kurz=t=>t.length>150?t.slice(0,147).replace(/\s+\S*$/,'')+' …':t;
    function zeigen(){
      const q=feld.value.trim(), x=X();
      if(!q){ liste.innerHTML='<div class="such-leer">'+esc(x.start)+'<div class="such-bsp">'+x.bsp.map(b=>'<button type="button">'+esc(b)+'</button>').join('')+'</div></div>';
        liste.querySelectorAll('.such-bsp button').forEach(b=>b.addEventListener('click',()=>{ feld.value=b.textContent; zeigen(); feld.focus(); }));
        status.textContent=''; treffer=[]; return; }
      if(!idx.length){ liste.innerHTML='<div class="such-leer">'+esc(x.lade)+'</div>'; status.textContent=''; treffer=[]; return; }
      treffer=suchen(q, idx);
      if(!treffer.length){
        const mail='mailto:'+MAIL+'?subject='+encodeURIComponent(x.betreff)+'&body='+encodeURIComponent(x.body(q));
        liste.innerHTML='<div class="such-leer"><b>'+esc(x.nix)+'</b><br>'+esc(x.nix2)+'<br><a class="btn" href="'+mail+'">'+esc(x.frag)+'</a></div>';
        status.textContent=x.nix; return; }
      liste.innerHTML=treffer.map((o,i)=>'<a href="'+o.href+'" data-i="'+i+'"><span class="such-ort">'+esc(o.ort)+'</span><span class="such-titel">'+esc(o.titel)+'</span>'+
        (o.text?'<span class="such-text">'+esc(kurz(o.text))+'</span>':'')+'</a>').join('');
      liste.querySelectorAll('a').forEach(a=>a.addEventListener('click',e=>{ if(eigenerKlick(e)) return; e.preventDefault(); gehe(treffer[+a.dataset.i]); }));
      status.textContent=x.treffer(treffer.length);
    }
    function oeffnen(){
      ausloeser=document.activeElement;
      suchIndexHolen().then(i=>{ idx=i; if(!dlg.hidden && feld.value.trim()) zeigen(); });
      if(kopf) kopfMenu(false);
      // Kam der Aufruf aus dem Menue (unter 360 px), ist der Knopf jetzt ausgeblendet: Fokus spaeter auf den Menue-Knopf
      if(ausloeser && ausloeser!==document.body && ausloeser.offsetParent===null && menuBtn && menuBtn.offsetParent!==null) ausloeser=menuBtn;
      const x=X(); dlg.setAttribute('aria-label',x.label); feld.placeholder=x.ph; feld.setAttribute('aria-label',x.label); zu.textContent=x.zu;
      dlg.hidden=false; document.documentElement.classList.add('such-offen'); zeigen(); feld.focus(); feld.select();
    }
    function schliessen(zurueck){
      dlg.hidden=true; document.documentElement.classList.remove('such-offen');
      if(zurueck && ausloeser && ausloeser.focus) ausloeser.focus();
    }
    function gehe(o){
      schliessen(false);
      if(o.el && document.contains(o.el)) suchMarkieren(o.el); else location.href=o.href;
    }
    knopf.addEventListener('click',oeffnen);
    zu.addEventListener('click',()=>schliessen(true));
    dlg.addEventListener('click',e=>{ if(e.target===dlg) schliessen(true); });
    feld.addEventListener('input',()=>{ clearTimeout(timer); timer=setTimeout(zeigen,90); });
    feld.addEventListener('keydown',e=>{
      if(e.key==='Enter'){ e.preventDefault(); clearTimeout(timer); zeigen(); if(treffer[0]) gehe(treffer[0]); }
      if(e.key==='ArrowDown'){ const a=liste.querySelector('a'); if(a){ e.preventDefault(); a.focus(); } } });
    liste.addEventListener('keydown',e=>{ const a=[...liste.querySelectorAll('a')], i=a.indexOf(document.activeElement); if(i<0) return;
      if(e.key==='ArrowDown'&&a[i+1]){ e.preventDefault(); a[i+1].focus(); }
      if(e.key==='ArrowUp'){ e.preventDefault(); (a[i-1]||feld).focus(); } });
    document.addEventListener('keydown',e=>{
      if(!dlg.hidden && e.key==='Escape'){ e.preventDefault(); schliessen(true); return; }
      if(!dlg.hidden && e.key==='Tab'){ // Fokus bleibt im Fenster
        const f=[...dlg.querySelectorAll('input,button,a[href]')].filter(el=>!el.hidden && el.offsetParent!==null); const i=f.indexOf(document.activeElement);
        if(e.shiftKey && i<=0){ e.preventDefault(); f[f.length-1].focus(); } else if(!e.shiftKey && i===f.length-1){ e.preventDefault(); f[0].focus(); } }
      const tipp=/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement||{}).tagName||'');
      if(dlg.hidden && !tipp && (e.key==='/' || ((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==='k'))){ e.preventDefault(); oeffnen(); } });
  })();


  /* Geraete-Bewegung: Gruppe → iPhone → iPad → Mac → Gruppe. Das gewaehlte Geraet gleitet aus seiner Lage in der
     Gruppe gross in die Mitte (FLIP: Lage aus dem Layout, Bewegung per transform), die anderen blenden aus.
     Gruppe 5 s, Einzelgeraet 4,5 s, jeweils plus 1,4 s Bewegung. Haelt an bei Pause-Knopf, Maus, Tastaturfokus,
     unsichtbarem Tab; Punkt antippen oder wischen haelt an. „Bewegung reduzieren": nur die Gruppe. */
  (function(){
    const rot=document.querySelector('.dev-rot'); if(!rot) return;
    const MOVE=1400, DWELL_GROUP=5000, DWELL=4500, NAMES={iphone:'iPhone',ipad:'iPad',ipadsq:'iPad',watch:'Apple Watch',mac:'Mac'};
    const stage=rot.querySelector('.dev-stage'), dotsBox=rot.querySelector('.dev-dots'), pauseBtn=rot.querySelector('.dev-pause'), cap=rot.querySelector('.dev-cap');
    const imgs={}; stage.querySelectorAll('.devices img').forEach(im=>imgs[im.dataset.dev]=im);
    let states=[], i=0, mode='run', hov=false, foc=false, tHandle=null, tStart=0, remain=0;
    const suspended=()=>hov||foc||document.hidden;
    const stepFor=k=>MOVE+(states[k].startsWith('group')?DWELL_GROUP:DWELL);
    // Lage im Layout relativ zur Buehne (transforms veraendern das Layout nicht)
    function natural(im){ let x=0,y=0,e=im; while(e&&e!==stage){ x+=e.offsetLeft; y+=e.offsetTop; e=e.offsetParent; } return {x,y,w:im.offsetWidth,h:im.offsetHeight}; }
    function target(dev,n){
      const W=stage.clientWidth, H=stage.clientHeight-44, asp=n.w/n.h;
      // Watch einzeln 360 px hoch (Gehaeuse gut 230 px, ueber Apples 200 px), die anderen bis 560 px
      let h=Math.min(H-10, dev==='watch'?360:560), w=h*asp;
      if(w>W){ w=W; h=w/asp; }
      return {x:(W-w)/2, y:(H-h)/2, w, h};
    }
    function apply(){
      const st=states[i], grp=st==='groupA'?'A':st==='groupB'?'B':null;
      const stack=reducedMotion()&&fitsB();
      stage.classList.toggle('stack',stack);
      stage.dataset.show = stack ? 'all' : (grp||'single');
      Object.entries(imgs).forEach(([dev,im])=>{
        if(stack){ im.style.transform=''; im.style.opacity=''; return; }
        // Gruppe: deren Geraete zeigt das CSS (am Handy ohne Mac), die andere Gruppe blendet weich aus
        if(grp){ im.style.transform=''; im.style.opacity = im.parentElement.dataset.grp===grp ? '' : '0'; return; }
        if(dev!==st){ im.style.transform=''; im.style.opacity='0'; return; }
        const n=natural(im), tg=target(dev,n), s=tg.w/n.w;
        im.style.transform='translate('+(tg.x-n.x)+'px,'+(tg.y-n.y)+'px) scale('+s+')';
        im.style.opacity='1';
        cap.style.top=Math.round(tg.y+tg.h+14)+'px';   // Name direkt unter dem Geraet, nicht dahinter
      });
      cap.classList.toggle('on', !grp && !stack);
      if(!grp) cap.textContent=NAMES[st];
    }
    // Gruppe B nur, wenn iPhone + Watch im gemeinsamen Massstab nebeneinander in die Buehne passen (sonst weglassen, nicht verkleinern)
    function fitsB(){
      const g=stage.querySelector('.grpB'), gap=parseFloat(getComputedStyle(g).columnGap)||0;
      return imgs.iphone.offsetWidth+imgs.watch.offsetWidth+gap <= stage.clientWidth;
    }
    // Ablauf: Gruppe A, Gruppe B, dann einzeln Mac, iPad, iPhone, SQNZ-iPad, Apple Watch
    function available(){
      const W=stage.clientWidth;
      const macH=W/(imgs.mac.naturalWidth/imgs.mac.naturalHeight||1600/966);
      const macDa=!imgs.mac.classList.contains('fehlt');   // Bild gescheitert: Mac nicht einzeln zeigen
      return ['groupA', fitsB()&&'groupB', macDa&&macH>=200&&'mac', 'ipad', 'iphone', 'ipadsq', 'watch'].filter(Boolean);   // Apple: einzeln mindestens 200 px
    }
    function labels(){
      pauseBtn.setAttribute('aria-label', mode==='run' ? wort('Pause switching','Wechsel anhalten','Pausar el cambio') : wort('Resume switching','Wechsel fortsetzen','Reanudar el cambio'));
      cap.setAttribute('aria-live', mode==='run'?'off':'polite');
      rot.classList.toggle('paused', mode!=='run');
    }
    function arm(ms){ clearTimeout(tHandle); remain=ms; tStart=performance.now(); if(!suspended()) tHandle=setTimeout(()=>{ if(mode==='run') go(i+1); }, ms); }
    function freeze(){ if(tHandle){ clearTimeout(tHandle); tHandle=null; remain=Math.max(0, remain-(performance.now()-tStart)); } }
    function resume(){ if(mode==='run' && !suspended() && !tHandle) arm(remain); }
    function build(){
      states=available(); if(i>=states.length) i=0;
      dotsBox.innerHTML='';
      states.forEach((s,k)=>{const b=document.createElement('button');b.type='button';
        const nm=s==='groupA'?wort('Mac and iPad','Mac und iPad','Mac y iPad'):s==='groupB'?wort('iPhone and Apple Watch','iPhone und Apple Watch','iPhone y Apple Watch'):NAMES[s];
        b.setAttribute('aria-label',wort('Show '+nm, nm+' zeigen', 'Mostrar '+nm));
        b.addEventListener('click',()=>{ mode='stop'; clearTimeout(tHandle); tHandle=null; go(k); });
        dotsBox.appendChild(b);});
      render();
    }
    function render(){
      if(reducedMotion()){ i=0; mode='stop'; clearTimeout(tHandle); tHandle=null; }
      apply();
      [...dotsBox.children].forEach((b,k)=>b.setAttribute('aria-current',k===i?'true':'false'));
      labels();
      if(mode==='run' && states.length>1){ clearTimeout(tHandle); tHandle=null; remain=stepFor(i); tStart=performance.now(); if(!suspended()) arm(remain); }
    }
    function go(k){ i=(k+states.length)%states.length; render(); }
    pauseBtn.addEventListener('click',()=>{
      if(mode==='run'){ mode='hold'; freeze(); labels(); }
      else if(mode==='hold'){ mode='run'; labels(); resume(); }
      else { mode='run'; go(i+1); }
    });
    // nur die echte Maus haelt an: ein Tipp am Handy loeste sonst mouseenter aus, und mouseleave kam erst beim Tipp daneben
    rot.addEventListener('pointerenter',e=>{ if(e.pointerType!=='mouse') return; hov=true; freeze(); });
    rot.addEventListener('pointerleave',e=>{ if(e.pointerType!=='mouse') return; hov=false; resume(); });
    rot.addEventListener('focusin',()=>{ foc=true; freeze(); });
    rot.addEventListener('focusout',e=>{ if(!rot.contains(e.relatedTarget)){ foc=false; resume(); } });
    let x0=null;
    stage.addEventListener('touchstart',e=>{x0=e.changedTouches[0].clientX;},{passive:true});
    stage.addEventListener('touchend',e=>{ if(x0===null) return; const dx=e.changedTouches[0].clientX-x0; x0=null;
      if(Math.abs(dx)>40){ mode='stop'; clearTimeout(tHandle); tHandle=null; go(i+(dx<0?1:-1)); } },{passive:true});
    document.addEventListener('visibilitychange',()=>{ document.hidden?freeze():resume(); });
    // Fenstergroesse geaendert: Ziel neu berechnen, ohne Bewegung
    let rz; addEventListener('resize',()=>{ stage.classList.add('no-anim'); const n=available().length; if(n!==states.length) build(); else apply();
      clearTimeout(rz); rz=setTimeout(()=>stage.classList.remove('no-anim'),50); });
    beiAenderung(bewegungAus, build);
    /* Ist die Buehne beim Start unsichtbar (0 px breit), fallen Mac einzeln und „iPhone und Apple Watch" aus der
       Liste. Sobald sie sichtbar wird, neu aufbauen, ohne Bewegung. */
    if('ResizeObserver' in window){
      let w0=stage.clientWidth;
      new ResizeObserver(()=>{ const w=stage.clientWidth;
        if(w0===0 && w>0){ stage.classList.add('no-anim'); build(); setTimeout(()=>stage.classList.remove('no-anim'),50); }
        w0=w; }).observe(stage);
    }
    // Scheitert das Mac-Bild erst nach diesem Skript, gibt es kein load: dann baut error die Liste.
    if(imgs.mac.complete) build(); else { imgs.mac.addEventListener('load',build,{once:true}); imgs.mac.addEventListener('error',build,{once:true}); }
    addEventListener('load',()=>{ stage.classList.add('no-anim'); if(states.length) apply(); else build(); setTimeout(()=>stage.classList.remove('no-anim'),50); });
  })();
  // Darstellungs-Schalter: System / Hell / Dunkel, die Logik liegt in casy-kopf.js (window.casyTheme)
  (function(){
    const btns=[...document.querySelectorAll('[data-theme-set]')];
    const sync=()=>btns.forEach(b=>b.setAttribute('aria-pressed', String(b.dataset.themeSet===window.casyTheme.get())));
    btns.forEach(b=>b.addEventListener('click',()=>{ window.casyTheme.set(b.dataset.themeSet); sync(); }));
    btns.forEach(b=>b.addEventListener('pointerenter',()=>{ b.title=b.getAttribute('aria-label')||''; }));
    sync();
  })();
})();
