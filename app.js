/* Editor da Revista Coocerqui — tudo roda no navegador (GitHub Pages). */
const CORES_BALAO = {verde:'#1a9a3e', vermelho:'#e3121a', azul:'#1d3f94', azulclaro:'#27a7d8', marrom:'#a8742a', rosa:'#e0408c', laranja:'#f28c00', preto:'#3a2a20'};
const TIPOS = {cooperado:'Preço Cooperado', depor:'De / Por', leve:'Leve N por R$', unico:'Preço único'};
const uid = () => Math.random().toString(36).slice(2, 9);

let state = carregarLocal() || novoEstado();
let sel = {p: 0, f: null, x: null};
const bdic = {arquivos: {}, urls: {}};   // codigo -> File / objectURL

function novoEstado(){ return {validade:'', paginas:[{id:uid(), tipo:'capa', capa:null, faixas:[]}]}; }
function novaFaixa(nome='Fornecedor'){ return {id:uid(), fornecedor:nome, fundo:null, corFundo:'#c4161c', logo:null, lado:'esq', corBalao:'verde', colunas:0, produtos:[]}; }
function novoProduto(){ return {id:uid(), codigo:'', nome:'Novo produto', tipo:'cooperado', preco:'', preco2:'', leveQtd:'', leveTotal:'', selo:true, obs:'', foto:null}; }

/* ---------- utilidades ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function aviso(t){ const a=$('#aviso'); a.textContent=t; a.classList.add('on'); clearTimeout(a._t); a._t=setTimeout(()=>a.classList.remove('on'),2600); }
function num(v){ if(v===''||v==null) return null; const n=parseFloat(String(v).replace(/[R$\s]/g,'').replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.')); return isNaN(n)?null:n; }
function partes(v){ const n=num(v); if(n==null) return null; const [i,c]=n.toFixed(2).split('.'); return {i, c}; }
function brl(v){ const n=num(v); return n==null?'0,00':n.toFixed(2).replace('.',','); }
function lerArquivo(file){ return new Promise(r=>{ const fr=new FileReader(); fr.onload=()=>r(fr.result); fr.readAsDataURL(file); }); }
const hist=[], refazer=[]; let ultimoHist=0, restaurando=false;
function registrar(){ if(restaurando) return; const j=JSON.stringify(state); if(j===hist[hist.length-1]) return;
  const agora=Date.now(); if(hist.length>1 && agora-ultimoHist<700 && document.activeElement?.matches('input,textarea')) hist[hist.length-1]=j; else hist.push(j);
  ultimoHist=agora; refazer.length=0; if(hist.length>60) hist.shift(); }
function desfazer(){ if(hist.length<2) return aviso('Nada para desfazer'); refazer.push(hist.pop()); restaurar(hist[hist.length-1]); aviso('Desfeito'); }
function refazerAcao(){ if(!refazer.length) return aviso('Nada para refazer'); const j=refazer.pop(); hist.push(j); restaurar(j); aviso('Refeito'); }
function restaurar(j){ restaurando=true; state=JSON.parse(j);
  if(!state.paginas[sel.p]) sel={p:0,f:null,x:null};
  const pg=state.paginas[sel.p]; if(!pg.faixas?.[sel.f]) {sel.f=null; sel.x=null;} else if(!pg.faixas[sel.f].produtos[sel.x]) sel.x=null;
  try{ localStorage.setItem('revistaCoocerqui', j); }catch(e){} render(); restaurando=false; }
function salvarLocal(){ registrar(); try{ localStorage.setItem('revistaCoocerqui', JSON.stringify(state)); }catch(e){ /* imagens grandes podem passar do limite: use "Salvar projeto" */ } }
function carregarLocal(){ try{ return JSON.parse(localStorage.getItem('revistaCoocerqui')); }catch(e){ return null; } }
function mudou(){ salvarLocal(); render(); }

/* ---------- balões de preço ---------- */
function valorHTML(v){ const p=partes(v); if(!p) return '<div class="valor"><span class="rs">R$</span><span class="int">0</span><span class="cent">,00</span></div>';
  return `<div class="valor"><span class="rs">R$</span><span class="int">${p.i}</span><span class="cent">,${p.c}</span></div>`; }
function balao(pr, cor){
  const c = CORES_BALAO[cor] || cor;
  if(pr.tipo==='unico') return `<div class="bal unico" style="--c:${c}">${valorHTML(pr.preco)}</div>`;
  if(pr.tipo==='depor') return `<div class="bal" style="--c:${c}">
      <span class="peq"><small>DE: R$</small>${brl(pr.preco)}</span>
      <div class="grande"><span class="rot">POR:</span>${valorHTML(pr.preco2)}</div></div>`;
  if(pr.tipo==='leve'){
    const qtd=num(pr.leveQtd)||2; const tot=num(pr.leveTotal); const unit = num(pr.preco2) ?? (tot? tot/qtd : null);
    return `<div class="bal" style="--c:${c}">
      <div class="linha"><span class="peq"><small>R$</small>${brl(pr.preco)}</span>
      <span class="leve">LEVE <b>${qtd}</b> POR:<br><b>R$ ${brl(tot)}</b></span></div>
      <div class="grande"><span class="rot">Nesta promoção a unidade sai por:</span>${valorHTML(unit)}</div></div>`;
  }
  return `<div class="bal" style="--c:${c}">
      <span class="peq"><small>R$</small>${brl(pr.preco)}</span>
      <div class="grande"><span class="rot">🛒 Preço Cooperado:</span>${valorHTML(pr.preco2)}</div></div>`;
}

/* ---------- fotos (upload ou pasta BDIC) ---------- */
function fotoDe(pr){ return pr.foto || (pr.codigo && bdic.urls[String(pr.codigo).trim()]) || null; }
async function escolherBdic(){
  if(!window.showDirectoryPicker){ aviso('Use Chrome ou Edge para ler a pasta BDIC'); return; }
  try{
    const dir = await window.showDirectoryPicker();
    let n=0;
    async function varrer(d){ for await (const [nome, h] of d.entries()){
      if(h.kind==='directory') await varrer(h);
      else if(/\.(png|jpe?g|webp)$/i.test(nome)){ const m=nome.match(/^(\d+)/); if(m && !bdic.urls[m[1]]){ const f=await h.getFile(); bdic.urls[m[1]]=URL.createObjectURL(f); n++; } }
    }}
    await varrer(dir);
    aviso(`${n} fotos encontradas na pasta BDIC`); render();
  }catch(e){ if(e.name!=='AbortError') aviso('Não consegui ler a pasta'); }
}

/* ---------- desenho das páginas ---------- */
function colunasAuto(n){ return n<=2?2 : n===3?3 : n===4?2 : n<=6?3 : 4; }
function render(){
  const palco=$('#palco'); palco.innerHTML='';
  state.paginas.forEach((pg, pi)=>{
    const el=document.createElement('div'); el.className='pagina'+(pi===sel.p?' selecionada':''); el.dataset.p=pi;
    if(pg.tipo==='capa'){
      el.innerHTML = pg.capa ? `<img class="capa-img" src="${pg.capa}">` : `<div class="vazio">Capa<br><small>Envie a imagem da capa no painel</small></div>`;
    } else {
      const fx = pg.faixas.map((f, fi)=>{
        const n=f.produtos.length, col=f.colunas||colunasAuto(n);
        const prods = f.produtos.map((pr, xi)=>{ const ft=fotoDe(pr);
          return `<div class="prod ${pi===sel.p&&fi===sel.f&&xi===sel.x?'sel':''}" style="transform:translate(${pr.dx||0}px,${pr.dy||0}px)" data-p="${pi}" data-f="${fi}" data-x="${xi}">
            <div class="foto">${pr.selo?'<div class="selo">COMPROU<br>VIROU<br>PRESENTE<br>PRODUTO<br>PARTICIPANTE</div>':''}
              ${ft?`<img src="${ft}" style="transform:scale(${pr.escala||1})">`:`<div class="sem">${esc(pr.codigo)||'foto'}</div>`}</div>
            <div class="info"><div class="nome">${esc(pr.nome)}</div>${balao(pr, f.corBalao)}</div>
            ${pr.obs?`<div class="obs">${esc(pr.obs)}</div>`:''}</div>`; }).join('');
        const cardHTML = `<div class="card ${col>=3?'compacto':''} ${col>=4?'mini4':''}" style="--col:${col}">${prods||''}</div>`;
        const relCard = f.cardRel ? `<div class="card-rel" style="left:${f.cardRel[0]}%;top:${f.cardRel[1]}%;width:${f.cardRel[2]}%;height:${f.cardRel[3]}%">${cardHTML}</div>` : '';
        if(pg.fundo && f.cheia && f.rect){ const [x,y,w]=f.rect; const h = f.alturaFaixa ? Math.round(w*f.alturaFaixa/794) : f.rect[3];
          return `<div class="faixa livre cheia ${pi===sel.p&&fi===sel.f?'sel':''}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background-image:url(${f.fundoFaixa})" data-p="${pi}" data-f="${fi}">${relCard}<span class="alca"></span></div>`; }
        if(!pg.fundo && f.fundoFaixa && f.cardRel && !f.fundo){
          return `<div class="faixa com-img ${pi===sel.p&&fi===sel.f?'sel':''}" style="background-image:url(${f.fundoFaixa});height:${f.alturaFaixa||280}px" data-p="${pi}" data-f="${fi}">${relCard}</div>`; }
        if(pg.fundo && f.rect){ const [x,y,w,h]=f.rect;
          return `<div class="faixa livre ${pi===sel.p&&fi===sel.f?'sel':''}" style="left:${x-2}px;top:${y-2}px;width:${w+4}px;height:${h+4}px" data-p="${pi}" data-f="${fi}">
            <div class="card ${col>=3?'compacto':''} ${col>=4?'mini4':''}" style="--col:${col}">${prods||''}</div><span class="alca"></span></div>`; }
        const fundo = f.fundo?`background-image:url(${f.fundo});`:`background:${f.corFundo};`;
        return `<div class="faixa ${f.lado==='dir'?'logo-dir':''} ${pi===sel.p&&fi===sel.f?'sel':''}" style="${fundo}" data-p="${pi}" data-f="${fi}">
          <div class="logo">${f.logo?`<img src="${f.logo}">`:`<div class="logo-txt">${esc(f.fornecedor)}</div>`}</div>
          <div class="card ${col>=3?'compacto':''} ${col>=4?'mini4':''}" style="--col:${col}">${prods||'<div class="vazio" style="font-size:12px">Adicione produtos</div>'}</div></div>`;
      }).join('');
      el.innerHTML = (pg.fundo?`<img class="capa-img" src="${pg.fundo}" style="position:absolute;inset:0">`:'') + `<div class="faixas ${pg.fundo?'sobre-fundo':''}">${fx||''}${pg.faixas.length<5 && !pg.fundo ? `<div class="add-faixa-pg ${fx?'':'cheio'}" data-p="${pi}">
          ${fx?'':'<div class="add-titulo">Página em branco</div>'}
          <div class="add-botoes"><button data-addfx="existente">＋ Faixa existente</button><button data-addfx="nova">⬆ Subir faixa nova</button></div></div>`:''}</div>
        ${state.validade?`<div class="validade"><span>${esc(state.validade)}</span></div>`:''}`;
    }
    palco.appendChild(el);
  });
  renderPainel();
}

$('#palco').addEventListener('click', e=>{
  document.activeElement?.blur?.();
  const bt=e.target.closest('[data-addfx]');
  if(bt){ sel={p:+bt.closest('.add-faixa-pg').dataset.p,f:null,x:null};
    if(state.paginas[sel.p].faixas.length>=5) return aviso('Máximo de 5 faixas por página');
    if(bt.dataset.addfx==='existente'){ render(); abrirGaleriaFaixas(); } else $('#inFaixaNova').click(); return; }
  const pr=e.target.closest('.prod'), fx=e.target.closest('.faixa'), pg=e.target.closest('.pagina');
  if(pr) sel={p:+pr.dataset.p, f:+pr.dataset.f, x:+pr.dataset.x};
  else if(fx) sel={p:+fx.dataset.p, f:+fx.dataset.f, x:null};
  else if(pg) sel={p:+pg.dataset.p, f:null, x:null};
  render();
});

/* ---------- painel lateral ---------- */
function renderPainel(){
  $('#inValidade').value = state.validade||'';
  $('#listaPaginas').innerHTML = state.paginas.map((p,i)=>`<li class="${i===sel.p?'ativo':''}" data-i="${i}">
     <span>${i+1}. ${p.tipo==='capa'?'Capa':(p.faixas.map(f=>f.fornecedor).join(', ')||'Página')}</span>
     <span><button class="mini" data-acao="cima">↑</button><button class="mini" data-acao="baixo">↓</button><button class="mini perigo" data-acao="del">✕</button></span></li>`).join('');
  const pg=state.paginas[sel.p];
  // página
  if(!pg){ $('#edPagina').innerHTML=''; $('#edFaixa').innerHTML=''; $('#edProduto').innerHTML=''; return; }
  if(pg.tipo==='capa'){
    $('#edPagina').innerHTML = `<h3>Capa</h3><label>Imagem da capa (A4)<input type="file" accept="image/*" data-up="capa"></label>`;
  } else {
    $('#edPagina').innerHTML = `<div class="linha-titulo"><h3>Faixas da página ${sel.p+1}</h3><button class="mini" id="btAddFaixa">+ Faixa</button></div>
      <ol class="lista">${pg.faixas.map((f,i)=>`<li class="${i===sel.f?'ativo':''}" data-faixa="${i}" draggable="true" title="Arraste para mudar a ordem"><span>⠿ ${esc(f.fornecedor)} (${f.produtos.length})</span>
      <span><button class="mini" data-fa="cima">↑</button><button class="mini" data-fa="baixo">↓</button><button class="mini perigo" data-fa="del">✕</button></span></li>`).join('')}</ol>`;
  }
  if(pg.tipo!=='capa') $('#edPagina').innerHTML += `<label>Exportar esta página como modelo<button class="mini" id="btExpModelo" style="width:100%;margin:3px 0 0">⬇ Baixar modelo (.zip)</button></label>`;
  // faixa
  const f = pg.faixas?.[sel.f];
  $('#edFaixa').innerHTML = !f ? '' : `<h3>Faixa: ${esc(f.fornecedor)}</h3>
    <button class="mini" id="btTrocarFaixa" style="width:100%;margin:2px 0 4px;padding:6px">🔄 Trocar faixa</button>
    <label>Faixa pronta<select id="selFaixaModelo"><option value="">— escolher da biblioteca —</option>${modelos.faixas.map(m=>`<option ${m.fornecedor===f.fornecedor?'selected':''}>${esc(m.fornecedor)}</option>`).join('')}</select></label>
    <label>Fornecedor<input data-f="fornecedor" value="${esc(f.fornecedor)}"></label>
    <div class="grade2"><label>Logo<input type="file" accept="image/*" data-up="logo"></label>
      <label>Fundo da faixa<input type="file" accept="image/*" data-up="fundo"></label></div>
    <div class="grade3"><label>Cor de fundo<input type="color" data-f="corFundo" value="${f.corFundo}"></label>
      <label>Logo do lado<select data-f="lado"><option value="esq">Esquerdo</option><option value="dir" ${f.lado==='dir'?'selected':''}>Direito</option></select></label>
      <label>Colunas<select data-f="colunas">${[0,1,2,3,4].map(n=>`<option value="${n}" ${f.colunas==n?'selected':''}>${n||'Auto'}</option>`).join('')}</select></label></div>
    <label>Cor dos balões<select data-f="corBalao">${Object.keys(CORES_BALAO).map(k=>`<option ${f.corBalao===k?'selected':''}>${k}</option>`).join('')}</select></label>
    ${f.fundo||f.logo?`<button class="mini" id="btTiraFundo">Remover fundo/logo</button>`:''}
    <div class="linha-titulo" style="margin-top:8px"><b>Produtos</b><button class="mini" id="btAddProd">+ Produto</button></div>
    <ol class="lista">${f.produtos.map((p,i)=>`<li class="${i===sel.x?'ativo':''}" data-prod="${i}"><span>${esc(p.nome)}</span>
      <span><button class="mini" data-pa="cima">↑</button><button class="mini" data-pa="baixo">↓</button><button class="mini perigo" data-pa="del">✕</button></span></li>`).join('')}</ol>`;
  // produto
  const pr = f?.produtos?.[sel.x];
  if(!pr){ $('#edProduto').innerHTML=''; return; }
  const rot = {cooperado:['Preço normal','Preço cooperado'], depor:['De','Por'], leve:['Preço unitário','Unidade na promoção (opcional)'], unico:['Preço','']}[pr.tipo];
  $('#edProduto').innerHTML = `<h3>Produto</h3>
    <div class="grade2"><label>Código (ERP)<input data-x="codigo" value="${esc(pr.codigo)}"></label>
      <label>Tipo de preço<select data-x="tipo">${Object.entries(TIPOS).map(([k,v])=>`<option value="${k}" ${pr.tipo===k?'selected':''}>${v}</option>`).join('')}</select></label></div>
    <label>Descrição<textarea rows="2" data-x="nome">${esc(pr.nome)}</textarea></label>
    <div class="grade2"><label>${rot[0]}<input data-x="preco" value="${esc(pr.preco)}" placeholder="0,00"></label>
      ${rot[1]?`<label>${rot[1]}<input data-x="preco2" value="${esc(pr.preco2)}" placeholder="0,00"></label>`:''}</div>
    ${pr.tipo==='leve'?`<div class="grade2"><label>Leve (qtd)<input data-x="leveQtd" value="${esc(pr.leveQtd)}" placeholder="2"></label>
      <label>Por R$ (total)<input data-x="leveTotal" value="${esc(pr.leveTotal)}" placeholder="7,98"></label></div>`:''}
    <label>Observação (ex.: Exceto loja Pereira Ignácio)<input data-x="obs" value="${esc(pr.obs)}"></label>
    <label class="check"><input type="checkbox" data-x="selo" ${pr.selo?'checked':''}> Selo "Produto participante"</label>
    <label>Foto (upload)<input type="file" accept="image/*" data-up="foto"></label>
    ${pr.foto?'<button class="mini" id="btTiraFoto">Usar foto da BDIC</button>':''}
    <button class="mini" id="btResetPos">↺ Voltar posição e tamanho originais</button>`;
}

/* eventos do painel (delegação) */
const painel = document.querySelector('.painel');
painel.addEventListener('click', e=>{
  const b=e.target; const pg=state.paginas[sel.p];
  const li=b.closest('#listaPaginas li');
  if(li){ const i=+li.dataset.i, a=b.dataset.acao;
    if(a==='del'){ if(confirm('Apagar esta página?')){ state.paginas.splice(i,1); sel={p:Math.max(0,i-1),f:null,x:null}; } }
    else if(a==='cima'&&i>0){ [state.paginas[i-1],state.paginas[i]]=[state.paginas[i],state.paginas[i-1]]; sel.p=i-1; }
    else if(a==='baixo'&&i<state.paginas.length-1){ [state.paginas[i+1],state.paginas[i]]=[state.paginas[i],state.paginas[i+1]]; sel.p=i+1; }
    else if(!a) sel={p:i,f:null,x:null};
    return mudou();
  }
  const lf=b.closest('[data-faixa]');
  if(lf){ const i=+lf.dataset.faixa, a=b.dataset.fa, L=pg.faixas;
    if(a==='del'){ if(confirm('Apagar esta faixa?')){ L.splice(i,1); sel.f=null; } }
    else if(a==='cima') return reordenarFaixa(pg,i,i-1);
    else if(a==='baixo') return reordenarFaixa(pg,i,i+1);
    else if(!a){ sel.f=i; sel.x=null; }
    return mudou();
  }
  const lp=b.closest('[data-prod]');
  if(lp){ const i=+lp.dataset.prod, a=b.dataset.pa, L=pg.faixas[sel.f].produtos;
    if(a==='del'){ L.splice(i,1); sel.x=null; }
    else if(a==='cima'&&i>0){ [L[i-1],L[i]]=[L[i],L[i-1]]; sel.x=i-1; }
    else if(a==='baixo'&&i<L.length-1){ [L[i+1],L[i]]=[L[i],L[i+1]]; sel.x=i+1; }
    else if(!a) sel.x=i;
    return mudou();
  }
  if(b.id==='btExpModelo') exportarModelo();
  if(b.id==='btTrocarFaixa'){ abrirGaleriaFaixas(); $('#galeria').dataset.modo='trocar'; $('#galeria h3').textContent='Trocar "'+pg.faixas[sel.f].fornecedor+'" por:'; }
  if(b.id==='btAddFaixa'){ if(pg.faixas.length>=5) return aviso('Máximo de 5 faixas por página'); abrirGaleriaFaixas(); }
  if(b.id==='btAddProd'){ const f=pg.faixas[sel.f]; f.produtos.push(novoProduto()); sel.x=f.produtos.length-1; mudou(); }
  if(b.id==='btResetPos'){ const pr=pg.faixas[sel.f].produtos[sel.x]; pr.dx=0; pr.dy=0; pr.escala=1; mudou(); }
  if(b.id==='btTiraFoto'){ pg.faixas[sel.f].produtos[sel.x].foto=null; mudou(); }
  if(b.id==='btTiraFundo'){ const f=pg.faixas[sel.f]; f.fundo=null; f.logo=null; mudou(); }
});
let arrastandoFaixa=null;
painel.addEventListener('dragstart', e=>{ const li=e.target.closest('[data-faixa]'); if(li){ arrastandoFaixa=+li.dataset.faixa; e.dataTransfer.effectAllowed='move'; } });
painel.addEventListener('dragover', e=>{ const li=e.target.closest('[data-faixa]'); if(li && arrastandoFaixa!=null){ e.preventDefault(); document.querySelectorAll('[data-faixa]').forEach(x=>x.classList.toggle('alvo',x===li)); } });
painel.addEventListener('drop', e=>{ const li=e.target.closest('[data-faixa]'); if(li && arrastandoFaixa!=null){ e.preventDefault(); const de=arrastandoFaixa; arrastandoFaixa=null; reordenarFaixa(state.paginas[sel.p], de, +li.dataset.faixa); } });
painel.addEventListener('dragend', ()=>{ arrastandoFaixa=null; document.querySelectorAll('.alvo').forEach(x=>x.classList.remove('alvo')); });
painel.addEventListener('input', e=>{
  const t=e.target; const pg=state.paginas[sel.p];
  if(t.id==='inValidade'){ state.validade=t.value; salvarLocal(); renderPaginasSo(); return; }
  if(t.dataset.f){ const f=pg.faixas[sel.f]; if(t.dataset.f==='lado' && f.cardRel && f.lado!==t.value){ f.cardRel[0]=+(100-f.cardRel[0]-f.cardRel[2]).toFixed(2); } f[t.dataset.f] = t.dataset.f==='colunas'? +t.value : t.value; if(t.dataset.f==='lado'){ salvarLocal(); render(); return; } salvarLocal(); renderPaginasSo(); }
  if(t.dataset.x){ const pr=pg.faixas[sel.f].produtos[sel.x]; pr.exemplo=false; pr[t.dataset.x] = t.type==='checkbox'? t.checked : t.value;
    salvarLocal(); if(t.dataset.x==='tipo') render(); else renderPaginasSo(); }
});
painel.addEventListener('change', async e=>{
  const t=e.target;
  if(t.id==='selFaixaModelo'&&t.value){ const f=state.paginas[sel.p].faixas[sel.f]; f.fornecedor=t.value; aplicarModeloFaixa(f); return mudou(); } if(!t.dataset.up || !t.files[0]) return;
  const url=await lerArquivo(t.files[0]); const pg=state.paginas[sel.p];
  if(t.dataset.up==='capa') pg.capa=url;
  if(t.dataset.up==='logo') pg.faixas[sel.f].logo=url;
  if(t.dataset.up==='fundo') pg.faixas[sel.f].fundo=url;
  if(t.dataset.up==='foto') pg.faixas[sel.f].produtos[sel.x].foto=url;
  mudou();
});
// redesenha só as páginas, sem perder o foco do campo que está sendo digitado
function renderPaginasSo(){ const painelHTML=null; const ativo=document.activeElement;
  const r=renderPainel; renderPainel=()=>{}; render(); renderPainel=r;
  // atualiza nomes na lista sem recriar inputs
  document.querySelectorAll('#listaPaginas li span:first-child').forEach((s,i)=>{ const p=state.paginas[i]; s.textContent=`${i+1}. ${p.tipo==='capa'?'Capa':(p.faixas.map(f=>f.fornecedor).join(', ')||'Página')}`; });
  if(ativo) ativo.focus();
}

$('#btAddCapa').onclick=()=>{ state.paginas.push({id:uid(),tipo:'capa',capa:null,faixas:[]}); sel={p:state.paginas.length-1,f:null,x:null}; mudou(); };
$('#btAddModelo').onclick=()=>{
  if(!modelos.paginas.length) return aviso('Nenhuma página pronta na biblioteca ainda');
  const g=$('#galeria'); g.dataset.modo='pagina'; g.querySelector('h3').textContent='Escolha uma página pronta'; g.querySelector('.grade-modelos').innerHTML = `<div role="button" tabindex="0" class="cartao-modelo cartao-subir"><div class="sem-previa subir-previa">⬆<br>Subir páginas novas</div><span>Enviar uma ou várias imagens</span></div>` +
    minhasPaginas.map(m=>`<div role="button" tabindex="0" class="cartao-modelo cartao-minha" data-minha="${m.id}" data-busca="${esc([...(m.fornecedores||[]),...m.faixas.map(f=>f.fornecedor)].join(' '))}"><img src="${m.previa}"><span class="nome-pg">${esc(m.nome)}</span><small class="tag-env">(enviada)</small><i class="editar-nome" data-renomear="minha:${m.id}" title="Renomear">✏️</i><i class="ler-nomes" data-lernomes="${m.id}" title="Ler o nome dos fornecedores">🔎</i><i class="apagar-minha" data-apagar="${m.id}" title="Remover da galeria">✕</i></div>`).join('') +
    modelos.paginas.map((m,i)=>`<div role="button" tabindex="0" class="cartao-modelo" data-m="${i}" data-busca="${esc(m.faixas.join(' '))}">
    ${m.previa?`<img src="modelos/${m.previa}" loading="lazy">`:'<div class="sem-previa">sem prévia</div>'}<span class="nome-pg">${esc(nomeBib(m,i))}</span><i class="editar-nome" data-renomear="bib:${i}" title="Renomear">✏️</i></div>`).join('');
  g.classList.add('on'); limparBusca(); };
const semAcento=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function filtrarGaleria(){
  const g=$('#galeria'); const q=semAcento(g.querySelector('.busca-galeria').value).trim(); let n=0;
  g.querySelectorAll('.cartao-modelo').forEach(c=>{ if(c.matches('.cartao-subir,[data-fx="-1"]')) return;
    const ok=!q || q.split(/\s+/).every(p=>semAcento(c.textContent+' '+(c.dataset.busca||'')).includes(p)); c.style.display=ok?'':'none'; if(ok) n++; });
  g.querySelector('.sem-resultado').style.display = q && !n ? '' : 'none';
}
function limparBusca(){ const b=$('#galeria .busca-galeria'); b.value=''; filtrarGaleria(); setTimeout(()=>b.focus(),50); }
function abrirGaleriaFaixas(){
  const g=$('#galeria'); g.dataset.modo='faixa'; g.querySelector('h3').textContent='Escolha uma faixa';
  g.querySelector('.grade-modelos').innerHTML = `<div role="button" tabindex="0" class="cartao-modelo cartao-faixa" data-fx="-1"><div class="sem-previa faixa-previa">+ Faixa em branco</div><span>Faixa em branco</span></div>` +
    modelos.faixas.map((m,i)=>`<div role="button" tabindex="0" class="cartao-modelo cartao-faixa" data-fx="${i}">${m.faixaImg?`<img src="modelos/${m.faixaImg}" loading="lazy">`:'<div class="sem-previa faixa-previa">sem prévia</div>'}<span>${esc(m.fornecedor)} (${m.qtd||0})</span></div>`).join('');
  g.classList.add('on'); limparBusca(); }
function paraCheia(f){
  if(f.cheia) return;
  const alt=f.alturaFaixa||280; const top = f.tira ? f.tira[0] : Math.max(0,(f.rect?.[1]||0)-20);
  f.cheia=true; f.rect=[0,top,794,alt]; if(!f.fundoFaixa){ f.fundoFaixa=''; f.cardRel=[3,6,94,88]; }
}
function reordenarFaixa(pg, de, para){
  if(para<0 || para>=pg.faixas.length || de===para) return;
  if(pg.fundo){ pg.faixas.forEach(paraCheia); pg.faixas.sort((a,b)=>a.rect[1]-b.rect[1]); }
  const [f]=pg.faixas.splice(de,1); pg.faixas.splice(para,0,f);
  if(pg.fundo){ let y=Math.min(...pg.faixas.map(x=>x.rect[1]));
    pg.faixas.forEach(x=>{ const h=x.alturaFaixa?Math.round(x.rect[2]*x.alturaFaixa/794):x.rect[3]; x.rect[1]=y; y+=h; }); }
  sel.f=para; sel.x=null; mudou();
}
function trocarFaixa(i){
  const pg=state.paginas[sel.p]; const velha=pg.faixas[sel.f]; if(!velha) return;
  const nova = i<0 ? novaFaixa() : faixaDoModelo(modelos.faixas[i].fornecedor);
  if(velha.produtos.some(p=>!p.exemplo)) nova.produtos=velha.produtos;
  if(pg.fundo){
    const alt=nova.alturaFaixa||280;
    if(velha.cheia){ const [x,y,w]=velha.rect; nova.rect=[x,y,w,Math.round(w*alt/794)]; }
    else { const [top,h] = velha.tira || [Math.max(0,velha.rect[1]-20), velha.rect[3]+40];
      nova.rect=[0, Math.max(0,Math.min(1123-alt, Math.round(top+(h-alt)/2))), 794, alt]; }
    nova.cheia=true; if(!nova.fundoFaixa){ nova.fundoFaixa=''; nova.cardRel=[3,6,94,88]; }
  }
  pg.faixas[sel.f]=nova; sel.x=null; mudou(); aviso('Faixa trocada (Ctrl+Z desfaz)');
}
function adicionarFaixa(i){
  const pg=state.paginas[sel.p]; const f = i<0 ? novaFaixa() : faixaDoModelo(modelos.faixas[i].fornecedor);
  if(pg.fundo){ const ys=pg.faixas.filter(x=>x.rect).map(x=>x.rect[1]+x.rect[3]); const alt=f.alturaFaixa||280; const y=Math.max(0,Math.min(1123-alt, ys.length?Math.max(...ys)+8:20));
    f.cheia=true; f.rect=[0,y,794,alt]; if(!f.fundoFaixa){ f.fundoFaixa=''; f.cardRel=[3,6,94,88]; } }
  pg.faixas.push(f); sel.f=pg.faixas.length-1; sel.x=null; mudou();
  if(pg.fundo) aviso('Faixa adicionada: ligue o ✏️ Editar para posicionar');
}
$('#galeria').addEventListener('click', async e=>{
  const g=$('#galeria');
  if(e.target.closest('.input-nome')){ e.stopPropagation(); return; }
  const rn=e.target.closest('[data-renomear]');
  if(rn){ e.stopPropagation(); abrirRenomear(rn.dataset.renomear, rn.closest('.cartao-modelo')); return; }
  const ln=e.target.closest('[data-lernomes]');
  if(ln){ e.stopPropagation(); const p=minhasPaginas.find(x=>x.id===ln.dataset.lernomes); const span=ln.closest('.cartao-modelo').querySelector('.nome-pg');
    span.textContent='Lendo fornecedores…';
    for(const [i,f] of p.faixas.entries()){ const im=await carregarImg(f.faixaImg); const c=document.createElement('canvas'); c.width=im.naturalWidth; c.height=im.naturalHeight; c.getContext('2d').drawImage(im,0,0);
      const rec=await reconhecerFornecedor(c,f.cardRel); if(rec){ f.fornecedor=rec.nome; f.reconhecido=rec.como; } else if(f.reconhecido!=='manual') f.reconhecido=null; }
    if(!p.faixas.every(f=>f.tira)) { let y=0; p.faixas.forEach(f=>{ if(!f.tira){ f.tira=[y,f.alturaFaixa]; } y=f.tira[0]+f.tira[1]; }); }
    await completarComIA(p.fundo, p.faixas.filter(f=>f.reconhecido!=='manual'));
    const nomes=p.faixas.filter(f=>f.reconhecido).map(f=>f.fornecedor); if(nomes.length) p.nome=nomes.join(', ');
    span.textContent=p.nome; await DB.salvar(p); aviso(nomes.length?'Fornecedores lidos: confira e ajuste no ✏️ se precisar':'Não consegui ler os nomes dessa página'); return; }
  const ap=e.target.closest('[data-apagar]');
  if(ap){ e.stopPropagation(); if(confirm('Remover esta página da galeria?')){ DB.apagar(ap.dataset.apagar); minhasPaginas=minhasPaginas.filter(m=>m.id!==ap.dataset.apagar); ap.closest('.cartao-minha').remove(); } return; }
  if(e.target.closest('.cartao-subir')){ $('#inPaginaNova').click(); return; }
  const cm=e.target.closest('.cartao-minha');
  if(cm){ g.classList.remove('on'); usarPaginaEnviada(minhasPaginas.find(m=>m.id===cm.dataset.minha)); return; }
  const cf=e.target.closest('.cartao-faixa');
  if(cf){ g.classList.remove('on'); if(g.dataset.modo==='trocar') trocarFaixa(+cf.dataset.fx); else adicionarFaixa(+cf.dataset.fx); return; }
  const c=e.target.closest('.cartao-modelo');
  if(c){ const m=modelos.paginas[+c.dataset.m];
    const fx=m.faixas.map(faixaDoModelo); if(m.rects) fx.forEach((f,i)=>{ f.rect=m.rects[i]; if(m.tiras) f.tira=m.tiras[i]; });
    state.paginas.push({id:uid(),tipo:'produtos',fundo:m.fundo?('modelos/'+m.fundo):null,faixas:fx}); sel={p:state.paginas.length-1,f:0,x:null};
    g.classList.remove('on'); mudou(); setTimeout(()=>document.querySelectorAll('.pagina')[sel.p]?.scrollIntoView({behavior:'smooth'}),50); return; }
  if(e.target===g || e.target.closest('.fechar')) g.classList.remove('on');
});
$('#btAddPag').onclick=()=>{ state.paginas.push({id:uid(),tipo:'produtos',faixas:[]}); sel={p:state.paginas.length-1,f:null,x:null}; mudou(); };
$('#btBdic').onclick=escolherBdic;

/* ---------- modelos (pasta modelos/ do repositório) ---------- */
let modelos={faixas:[], paginas:[]};
fetch('modelos/modelos.json',{cache:'no-store'}).then(r=>r.json()).then(m=>{ modelos=m; render(); }).catch(()=>{});
function faixaDoModelo(nome){ const m=modelos.faixas.find(f=>f.fornecedor===nome); const f=novaFaixa(nome);
  if(m){ f.fundo=m.fundo?('modelos/'+m.fundo):null; f.logo=m.logo?('modelos/'+m.logo):null; f.corFundo=m.corFundo||f.corFundo; f.corBalao=m.corBalao||f.corBalao; f.lado=m.lado||'esq'; f.colunas=m.colunas||0;
    if(m.faixaImg){ f.fundoFaixa='modelos/'+m.faixaImg; f.cardRel=m.cardRel; f.alturaFaixa=m.alturaFaixa; }
    for(let i=0;i<(m.qtd||0);i++) f.produtos.push({...novoProduto(), nome:'Nome do produto', tipo:m.tipo||'cooperado', exemplo:true}); }
  return f; }
function aplicarModeloFaixa(f){ const m=modelos.faixas.find(x=>x.fornecedor===f.fornecedor); if(!m) return;
  const n=faixaDoModelo(m.fornecedor); Object.assign(f,{fundo:n.fundo,logo:n.logo,corFundo:n.corFundo,corBalao:n.corBalao,lado:n.lado,fundoFaixa:n.fundoFaixa,cardRel:n.cardRel,alturaFaixa:n.alturaFaixa}); }
async function imgParaArquivo(url, nome, pasta){ if(!url) return ''; if(url.startsWith('modelos/')) return url.slice(8);
  const ext=(url.match(/^data:image\/(\w+)/)||[,'png'])[1].replace('jpeg','jpg'); const arq=`img/${nome}.${ext}`;
  pasta.file(arq, url.split(',')[1], {base64:true}); return arq; }
async function exportarModelo(){
  const pg=state.paginas[sel.p]; if(!pg||pg.tipo!=='produtos') return aviso('Selecione uma página de produtos');
  const zip=new JSZip(); const faixas=[];
  for(const f of pg.faixas){ const slug=norm(f.fornecedor);
    faixas.push({fornecedor:f.fornecedor, fundo:await imgParaArquivo(f.fundo,slug+'-fundo',zip), logo:await imgParaArquivo(f.logo,slug+'-logo',zip), corFundo:f.corFundo, corBalao:f.corBalao, lado:f.lado, colunas:f.colunas}); }
  zip.file('modelo.json', JSON.stringify({faixas, paginas:[{nome:pg.faixas.map(f=>f.fornecedor).join(' + '), faixas:faixas.map(f=>f.fornecedor)}]}, null, 2));
  baixar(await zip.generateAsync({type:'blob'}), `modelo-${pg.faixas.map(f=>norm(f.fornecedor)).join('-')}.zip`);
  aviso('Modelo baixado: envie o .zip para o Claude incluir na biblioteca');
}

/* ---------- páginas enviadas pelo usuário (guardadas no navegador, IndexedDB) ---------- */
const DB={ abrir(){ return new Promise((ok,erro)=>{ const r=indexedDB.open('revistaCoocerqui',1); r.onupgradeneeded=()=>r.result.createObjectStore('paginas',{keyPath:'id'}); r.onsuccess=()=>ok(r.result); r.onerror=()=>erro(r.error); }); },
  async todas(){ const db=await this.abrir(); return new Promise(ok=>{ const q=db.transaction('paginas').objectStore('paginas').getAll(); q.onsuccess=()=>ok(q.result||[]); q.onerror=()=>ok([]); }); },
  async salvar(p){ const db=await this.abrir(); return new Promise(ok=>{ const t=db.transaction('paginas','readwrite'); t.objectStore('paginas').put(p); t.oncomplete=ok; }); },
  async apagar(id){ const db=await this.abrir(); return new Promise(ok=>{ const t=db.transaction('paginas','readwrite'); t.objectStore('paginas').delete(id); t.oncomplete=ok; }); } };
let minhasPaginas=[];
let nomesBib={}; try{ nomesBib=JSON.parse(localStorage.getItem('revistaNomesBib')||'{}'); }catch(e){}
const nomeBib=(m,i)=>nomesBib[m.hash||i]||m.nome;
DB.todas().then(l=>minhasPaginas=l).catch(()=>{});

function abrirRenomear(chave, cartao){
  const [tipo,id]=chave.split(':'); const m=$('#renomear');
  const p = tipo==='minha' ? minhasPaginas.find(x=>x.id===id) : modelos.paginas[+id];
  const nomeAtual = tipo==='minha' ? p.nome : nomeBib(p,+id);
  const img = tipo==='minha' ? p.previa : 'modelos/'+(p.fundo||p.previa);
  const prev=m.querySelector('.r-prev'); m.querySelector('.r-pagina').src=img;
  const conhecidos=[...new Set([...modelos.faixas.map(f=>f.fornecedor).filter(n=>!/ \d+$/.test(n)), ...minhasPaginas.flatMap(p=>[...(p.fornecedores||[]), ...p.faixas.flatMap(f=>f.fornecedores||[])])])].sort((x,y)=>x.localeCompare(y,'pt'));
  const tagsDe=f=> f.fornecedores || (/^Faixa \d+$/.test(f.fornecedor||'')?[]:(f.fornecedor||'').split(' / ').filter(Boolean));
  // cópia de trabalho das faixas (só vale ao salvar)
  let trab = tipo==='minha' ? p.faixas.map(f=>({...f, fornecedores:tagsDe(f)})) : [];
  let fundoImg=null; const pegarFundo=async()=> fundoImg || (fundoImg=await carregarImg(p.fundo));
  const recortar=async(top,h)=>{ const im=await pegarFundo(); const c=document.createElement('canvas'); c.width=794; c.height=h; c.getContext('2d').drawImage(im,0,top*im.naturalHeight/1123,im.naturalWidth,h*im.naturalHeight/1123,0,0,794,h); return c.toDataURL('image/jpeg',0.9); };
  const relDe=(r,top,h)=>[+(r[0]/7.94).toFixed(2), +((r[1]-top)/h*100).toFixed(2), +(r[2]/7.94).toFixed(2), +(r[3]/h*100).toFixed(2)];
  async function pedaco(top,h,base,tags){
    const r = base?.rect && base.rect[1]+base.rect[3]/2>=top && base.rect[1]+base.rect[3]/2<top+h ? base.rect : [40, Math.round(top+h*0.08), 714, Math.round(h*0.84)];
    return {...(base||{}), fornecedores:tags, tira:[top,h], alturaFaixa:h, faixaImg:await recortar(top,h), rect:r, cardRel:relDe(r,top,h),
      qtd: base?.rect===r ? (base.qtd||4) : 3, corBalao:base?.corBalao||'verde', tipo:base?.tipo||'cooperado'};
  }
  const nomeIn=()=>m.querySelector('.r-nome'), junta=()=>m.querySelector('.r-junta');
  const tagsDaLinha=l=>[...l.querySelectorAll('.tag')].map(t=>t.firstChild.textContent);
  const sincroniza=()=>{ m.querySelectorAll('.tags input').forEach(addTag,true); m.querySelectorAll('.r-faixa').forEach(l=>{ const i=+l.dataset.i; if(i>=0 && trab[i]) trab[i].fornecedores=tagsDaLinha(l); else if(i===-1) p._tagsPag=tagsDaLinha(l); }); };
  const atualizaNome=()=>{ if(junta()?.checked){ const ns=[...new Set([...m.querySelectorAll('.r-faixa')].flatMap(tagsDaLinha))]; if(ns.length) nomeIn().value=ns.join(', '); } };
  function addTag(inp, silencioso){ const v=inp.value.replace(/,$/,'').trim(); if(!v) return; const box=inp.parentElement;
    if(!tagsDaLinha(box).some(t=>t.toLowerCase()===v.toLowerCase())){ const t=document.createElement('span'); t.className='tag'; t.innerHTML=`${esc(v)}<b title="Tirar">✕</b>`; box.insertBefore(t,inp); }
    inp.value=''; if(silencioso!==true) atualizaNome(); }
  const linhaTags=(tags,i)=>`<div class="tags">${tags.map(t=>`<span class="tag">${esc(t)}<b title="Tirar">✕</b></span>`).join('')}<input list="listaFornecedores" placeholder="+ adicionar"></div>`;

  function desenhar(nomeVal, juntaVal){
    prev.querySelectorAll('.r-linha-div').forEach(x=>x.remove());
    trab.slice(1).forEach(f=>{ const d=document.createElement('div'); d.className='r-linha-div'; d.style.top=(f.tira[0]/1123*100)+'%'; prev.appendChild(d); });
    const temFaixas=trab.length>0;
    m.querySelector('.r-campos').innerHTML = `<label class="r-rot">Nome da página<input class="r-nome" value="${esc(nomeVal)}"></label>
      <datalist id="listaFornecedores">${conhecidos.map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
      ${tipo!=='minha'?'':`<div class="r-sub r-sub-linha"><span>${temFaixas?'Fornecedores de cada faixa':'Fornecedores da página'}</span><button class="mini r-separar">✂ Separar faixa</button></div>
        <p class="r-dica r-dica-corte">Clique na página grande, na altura onde a nova faixa começa. (Esc cancela)</p>
        ${temFaixas ? trab.map((f,i)=>`<div class="r-faixa" data-i="${i}"><div class="r-img-faixa"><img src="${f.faixaImg}">${i>0?`<button class="r-juntar" data-juntar="${i}" title="Juntar com a faixa de cima">🗑 juntar</button>`:''}</div>${linhaTags(f.fornecedores||[],i)}</div>`).join('')
          : `<p class="r-dica">Esta página não tem cards brancos, então as faixas não foram separadas. Use ✂ Separar faixa, ou coloque aqui os fornecedores da página toda.</p>
             <div class="r-faixa r-pagtoda" data-i="-1">${linhaTags(p._tagsPag||p.fornecedores||[],-1)}</div>`}
        <label class="check r-auto"><input type="checkbox" class="r-junta" ${juntaVal?'checked':''}> Nome da página = nomes dos fornecedores</label>`}`;
    m.querySelectorAll('.tags input').forEach(inp=>{
      inp.addEventListener('keydown',ev=>{ ev.stopPropagation();
        if(ev.key==='Enter'||ev.key===','){ ev.preventDefault(); addTag(inp); }
        else if(ev.key==='Backspace' && !inp.value){ const ts=inp.parentElement.querySelectorAll('.tag'); ts[ts.length-1]?.remove(); atualizaNome(); }
        else if(ev.key==='Escape') m.classList.remove('on'); });
      inp.addEventListener('change',()=>{ if(conhecidos.includes(inp.value.trim())) addTag(inp); });
      inp.addEventListener('blur',()=>addTag(inp)); });
    nomeIn().addEventListener('input',()=>{ if(junta()) junta().checked=false; });
  }
  desenhar(nomeAtual, true);
  m.classList.remove('cortando'); m.classList.add('on'); setTimeout(()=>(m.querySelector('.tags input')||nomeIn()).focus(),50);

  // linha-guia e corte na página grande
  prev.onmousemove=ev=>{ if(!m.classList.contains('cortando')) return; const g=prev.querySelector('.r-guia'); const r=m.querySelector('.r-pagina').getBoundingClientRect(); g.style.top=(ev.clientY-r.top)+'px'; };
  prev.onclick=async ev=>{
    if(!m.classList.contains('cortando')) return; m.classList.remove('cortando');
    const r=m.querySelector('.r-pagina').getBoundingClientRect(); const y=Math.round((ev.clientY-r.top)/r.height*1123);
    sincroniza(); const nv=nomeIn().value, jv=junta()?.checked;
    if(!trab.length){ trab=[await pedaco(0,y,null,p._tagsPag||p.fornecedores||[]), await pedaco(y,1123-y,null,[])]; }
    else { const i=trab.findIndex(f=>y>f.tira[0]+20 && y<f.tira[0]+f.tira[1]-20); if(i<0) return aviso('Clique mais para dentro de uma faixa');
      const f=trab[i], top=f.tira[0], bot=top+f.tira[1];
      trab.splice(i,1, await pedaco(top,y-top,f,f.fornecedores||[]), await pedaco(y,bot-y,f,[])); }
    desenhar(nv,jv); aviso('Faixa separada: coloque os fornecedores da nova faixa');
  };
  m.onclick=async ev=>{
    if(ev.target===m || ev.target.closest('.r-cancelar')){ m.classList.remove('on'); return; }
    const tg=ev.target.closest('.tag b'); if(tg){ tg.parentElement.remove(); atualizaNome(); return; }
    if(ev.target.closest('.r-separar')){ m.classList.add('cortando'); return; }
    const jn=ev.target.closest('[data-juntar]');
    if(jn){ sincroniza(); const nv=nomeIn().value, jv=junta()?.checked; const i=+jn.dataset.juntar, a=trab[i-1], b=trab[i];
      const top=a.tira[0], h=b.tira[0]+b.tira[1]-top; const base=a.rect?a:b;
      trab.splice(i-1,2, await pedaco(top,h,base,[...new Set([...(a.fornecedores||[]),...(b.fornecedores||[])])]));
      desenhar(nv,jv); atualizaNome(); return; }
    if(!ev.target.closest('.r-salvar')) return;
    const nome=nomeIn().value.trim()||nomeAtual;
    if(tipo==='minha'){ sincroniza();
      p.faixas=trab.map((f,i)=>({...f, fornecedor: f.fornecedores?.length? f.fornecedores.join(' / ') : `Faixa ${i+1}`, reconhecido: f.fornecedores?.length?'manual':null}));
      if(!trab.length) p.fornecedores=p._tagsPag||p.fornecedores||[];
      delete p._tagsPag; p.nome=nome; await DB.salvar(p); }
    else { nomesBib[p.hash||id]=nome; try{ localStorage.setItem('revistaNomesBib',JSON.stringify(nomesBib)); }catch(e){} }
    const span=cartao?.querySelector('.nome-pg'); if(span) span.textContent=nome;
    m.classList.remove('on'); aviso('Nomes salvos');
  };
  m.onkeydown=ev=>{ if(ev.key==='Escape'){ if(m.classList.contains('cortando')) m.classList.remove('cortando'); else m.classList.remove('on'); }
    if(ev.key==='Enter' && ev.target===nomeIn()) m.querySelector('.r-salvar').click(); };
}
function perguntar(texto, opcoes){
  return new Promise(ok=>{ const m=$('#pergunta'); m.querySelector('.p-texto').textContent=texto;
    m.querySelector('.p-botoes').innerHTML = opcoes.map(([v,t])=>`<button data-v="${v}">${t}</button>`).join('') + '<button data-v="" class="p-cancelar">Cancelar</button>';
    m.classList.add('on'); m.onclick=e=>{ const b=e.target.closest('button'); if(!b) return; m.classList.remove('on'); ok(b.dataset.v||null); }; });
}
function carregarImg(url){ return new Promise((ok,erro)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=erro; i.src=url; }); }
// acha os cards brancos da página (mesma lógica usada nas páginas da biblioteca)
function detectarCards(ctx){
  const W=794,H=1123,C=4, gw=Math.ceil(W/C), gh=Math.ceil(H/C); const d=ctx.getImageData(0,0,W,H).data; const g=new Uint8Array(gw*gh);
  for(let cy=0;cy<gh;cy++) for(let cx=0;cx<gw;cx++){ let b=0,t=0;
    for(let y=cy*C;y<Math.min(H,cy*C+C);y++) for(let x=cx*C;x<Math.min(W,cx*C+C);x++){ const i=(y*W+x)*4; t++; if(Math.min(d[i],d[i+1],d[i+2])>243) b++; }
    g[cy*gw+cx] = b/t>0.85 ? 1:0; }
  const vis=new Uint8Array(gw*gh), rects=[];
  for(let k=0;k<g.length;k++){ if(!g[k]||vis[k]) continue; let x0=1e9,y0=1e9,x1=0,y1=0; const pilha=[k]; vis[k]=1;
    while(pilha.length){ const p=pilha.pop(), x=p%gw, y=(p/gw)|0; x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
      for(const q of [p-1,p+1,p-gw,p+gw]){ if(q<0||q>=g.length||vis[q]||!g[q]) continue; if((q===p-1&&x===0)||(q===p+1&&x===gw-1)) continue; vis[q]=1; pilha.push(q); } }
    const r=[x0*C,y0*C,(x1-x0+1)*C,(y1-y0+1)*C]; if(r[2]>250 && r[3]>100) rects.push(r); }
  return rects.sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
}
async function hashPixels(img){
  const c=document.createElement('canvas'); c.width=img.naturalWidth; c.height=img.naturalHeight; const x=c.getContext('2d',{willReadFrequently:true});
  x.drawImage(img,0,0); const px=x.getImageData(0,0,c.width,c.height).data;
  const cab=new TextEncoder().encode(`${c.width}x${c.height}:`); const tudo=new Uint8Array(cab.length+px.length); tudo.set(cab); tudo.set(px,cab.length);
  const h=await crypto.subtle.digest('SHA-256',tudo); return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
/* ---------- reconhecer o fornecedor de cada faixa ---------- */
const ASS_W=64, ASS_H=24;
function assinatura(img, cardRel, sx=0, sy=0, sw=img.width||img.naturalWidth, sh=img.height||img.naturalHeight){
  const c=document.createElement('canvas'); c.width=ASS_W; c.height=ASS_H; const x=c.getContext('2d',{willReadFrequently:true});
  x.drawImage(img,sx,sy,sw,sh,0,0,ASS_W,ASS_H);
  if(cardRel){ x.fillStyle='#808080'; x.fillRect(cardRel[0]/100*ASS_W-1, cardRel[1]/100*ASS_H-1, cardRel[2]/100*ASS_W+2, cardRel[3]/100*ASS_H+2); }
  return x.getImageData(0,0,ASS_W,ASS_H).data;
}
function distancia(a,b){ let t=0; for(let i=0;i<a.length;i+=4) t+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]); return t/(a.length/4*3); }
let assBib=null; const cacheAprendidas=new Map();
// faixas que você já nomeou (páginas enviadas e faixas na revista) também servem de referência
async function assinaturasAprendidas(){
  const fontes=[]; minhasPaginas.forEach(p=>p.faixas.forEach(f=>fontes.push({nome:f.fornecedor,img:f.faixaImg,rel:f.cardRel})));
  state.paginas.forEach(p=>(p.faixas||[]).forEach(f=>{ if(f.fundoFaixa) fontes.push({nome:f.fornecedor,img:f.fundoFaixa,rel:f.cardRel}); }));
  const out=[];
  for(const f of fontes){ if(!f.img||!f.rel||/^Faixa \d+$/.test(f.nome)||f.img.startsWith('modelos/')) continue;
    const k=f.img.length+':'+f.img.slice(-64); let ass=cacheAprendidas.get(k);
    if(!ass){ try{ ass=assinatura(await carregarImg(f.img), f.rel); cacheAprendidas.set(k,ass); }catch(e){ continue; } }
    out.push({nome:f.nome, ass}); }
  return out;
}
async function assinaturasBiblioteca(){
  if(assBib) return assBib; assBib=[];
  for(const f of modelos.faixas){ if(!f.faixaImg) continue;
    try{ const im=await carregarImg('modelos/'+f.faixaImg); assBib.push({nome:f.fornecedor, ass:assinatura(im,f.cardRel)}); }catch(e){} }
  return assBib;
}
async function reconhecerFornecedor(stripCanvas, cardRel){
  const bib=[...await assinaturasBiblioteca(), ...await assinaturasAprendidas()]; const a=assinatura(stripCanvas,cardRel);
  const ds=bib.map(b=>({d:distancia(a,b.ass),nome:b.nome})).sort((x,y)=>x.d-y.d);
  const melhor=ds[0], segundo=ds.find(x=>x.nome!==melhor?.nome);
  if(melhor && melhor.d<14 && (!segundo || segundo.d-melhor.d>4)) return {nome:melhor.nome, como:'imagem'};
  return null;
}

/* ---------- leitura das logos com a IA da Anthropic (chave guardada só no navegador) ---------- */
const chaveIA=()=>{ try{ return localStorage.getItem('revistaChaveIA')||''; }catch(e){ return ''; } };
async function lerLogosIA(paginaDataURL, tiras){
  const chave=chaveIA(); if(!chave) return null;
  const faixasTxt=tiras.map((t,i)=>`Faixa ${i+1}: de y=${t[0]} até y=${t[0]+t[1]} (em pixels, página com 1123 px de altura)`).join('\n');
  const corpo={ model:'claude-haiku-5-5', max_tokens:400,
    messages:[{role:'user', content:[
      {type:'image', source:{type:'base64', media_type:'image/jpeg', data:paginaDataURL.split(',')[1]}},
      {type:'text', text:`Esta é uma página de revista de ofertas de supermercado, dividida em faixas horizontais. Cada faixa tem a logo de um fornecedor/marca fora do card branco de produtos.\n${faixasTxt}\n\nPara cada faixa, diga o nome da marca/fornecedor da logo, escrito como a marca escreve (ex.: "Heinz", "3 Corações", "Doces Léo"). Se a faixa não tiver logo (ex.: faixa temática), use um nome curto do tema. Responda APENAS com um JSON: ["nome faixa 1", "nome faixa 2", ...]`}
    ]}]};
  const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST', headers:{'content-type':'application/json','x-api-key':chave,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'}, body:JSON.stringify(corpo)});
  if(!r.ok){ const t=await r.text(); throw new Error(r.status===401?'Chave da IA inválida':`IA respondeu ${r.status}: ${t.slice(0,120)}`); }
  const j=await r.json(); const txt=(j.content||[]).map(c=>c.text||'').join('');
  const m=txt.match(/\[[\s\S]*\]/); if(!m) return null;
  const nomes=JSON.parse(m[0]); return Array.isArray(nomes)?nomes.map(n=>String(n).trim()):null;
}
/* ---------- IA gratuita no navegador (Florence-2, via Transformers.js) ---------- */
const modoIA=()=>{ try{ return localStorage.getItem('revistaModoIA')||'gratis'; }catch(e){ return 'gratis'; } };
let florence=null;
async function carregarFlorence(progresso){
  if(florence) return florence;
  const T=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1');
  const id='onnx-community/Florence-2-base-ft';
  const cb=p=>{ if(p.status==='progress' && p.total) progresso?.(`Baixando a IA gratuita (só na 1ª vez): ${Math.round(p.loaded/1e6)} de ${Math.round(p.total/1e6)} MB`); };
  const device = navigator.gpu ? 'webgpu' : 'wasm';
  let model;
  try{ model=await T.Florence2ForConditionalGeneration.from_pretrained(id,{dtype:'fp32',device,progress_callback:cb}); }
  catch(e){ model=await T.Florence2ForConditionalGeneration.from_pretrained(id,{dtype:'fp32',device:'wasm',progress_callback:cb}); }
  const processor=await T.AutoProcessor.from_pretrained(id), tokenizer=await T.AutoTokenizer.from_pretrained(id);
  florence={T,model,processor,tokenizer}; return florence;
}
async function lerLogoGratis(stripCanvas, cardRel){
  const W=stripCanvas.width, H=stripCanvas.height, cx=cardRel[0]/100*W, cw=cardRel[2]/100*W;
  const esq=cx, dir=W-(cx+cw); const x0= esq>=dir?0:cx+cw, w0=Math.max(esq,dir); if(w0<50) return null;
  const c=document.createElement('canvas'); c.width=w0; c.height=H; c.getContext('2d').drawImage(stripCanvas,x0,0,w0,H,0,0,w0,H);
  const {T,model,processor,tokenizer}=await carregarFlorence(aviso);
  const image=await T.RawImage.fromURL(c.toDataURL('image/png'));
  const task='<OCR_WITH_REGION>'; const prompts=processor.construct_prompts(task);
  const out=await model.generate({...tokenizer(prompts), ...await processor(image), max_new_tokens:60});
  const txt=tokenizer.batch_decode(out,{skip_special_tokens:false})[0];
  const res=processor.post_process_generation(txt,task,image.size)[task];
  if(!res?.labels?.length) return null;
  // a marca costuma ser o texto MAIOR da área da logo
  const itens=res.labels.map((l,i)=>{ const q=res.quad_boxes[i]; const ys=[q[1],q[3],q[5],q[7]]; return {t:l.replace(/<\/?s>/g,'').trim(), h:Math.max(...ys)-Math.min(...ys)}; })
    .filter(x=>/[A-Za-zÀ-ÿ]{2,}/.test(x.t)).sort((a,b)=>b.h-a.h);
  if(!itens.length) return null;
  const nome=itens[0].t.replace(/[®™©]/g,'').trim();
  return nome.length>1 ? nome.toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase()) : null;
}

async function completarComIA(fundo, faixas){
  if(!faixas.some(f=>!f.reconhecido)) return 0;
  if(modoIA()==='gratis'){
    let n=0;
    try{ for(const [i,f] of faixas.entries()){ if(f.reconhecido) continue; aviso(`IA gratuita lendo a logo da faixa ${i+1} de ${faixas.length}…`);
        const im=await carregarImg(f.faixaImg); const c=document.createElement('canvas'); c.width=im.naturalWidth; c.height=im.naturalHeight; c.getContext('2d').drawImage(im,0,0);
        const nome=await lerLogoGratis(c,f.cardRel); if(nome){ f.fornecedor=nome; f.reconhecido='ia'; n++; } }
    }catch(e){ aviso('IA gratuita: '+(e.message||e)); console.warn(e); }
    return n;
  }
  if(modoIA()==='desligada' || !chaveIA()) return 0;
  try{ aviso('Lendo as logos com a IA…');
    const nomes=await lerLogosIA(fundo, faixas.map(f=>f.tira)); let n=0;
    if(nomes) faixas.forEach((f,i)=>{ if(!f.reconhecido && nomes[i]){ f.fornecedor=nomes[i]; f.reconhecido='ia'; n++; } });
    return n;
  }catch(e){ aviso('IA: '+e.message); console.warn(e); return 0; }
}

async function subirPaginaNova(file, lote=false, naRevista=true){
  aviso('Analisando a página…');
  const img=await carregarImg(await lerArquivo(file));
  const hash=await hashPixels(img);
  const hArq=[...new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))].map(b=>b.toString(16).padStart(2,'0')).join('');
  const mesma=p=>p.hash===hash || p.hashArquivo===hArq;
  const igual = minhasPaginas.find(mesma) || modelos.paginas.find(mesma);
  if(igual && !confirm(`Essa página é idêntica a "${igual.id?igual.nome:nomeBib(igual,modelos.paginas.indexOf(igual))}", que já está na galeria.\n\nQuer subir mesmo assim?`)){ if(!lote) aviso('Envio cancelado'); return false; }
  const cv=document.createElement('canvas'); cv.width=794; cv.height=1123; const ctx=cv.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(img,0,0,794,1123);
  const rects=detectarCards(ctx);
  const fundo=cv.toDataURL('image/jpeg',0.92);
  const faixas=[];
  for(const [i,r] of rects.entries()){
    const top = i===0?0:Math.round((rects[i-1][1]+rects[i-1][3]+r[1])/2), bot = i===rects.length-1?1123:Math.round((r[1]+r[3]+rects[i+1][1])/2);
    const c2=document.createElement('canvas'); c2.width=794; c2.height=bot-top; c2.getContext('2d').drawImage(cv,0,top,794,bot-top,0,0,794,bot-top);
    const cardRel=[+(r[0]/7.94).toFixed(2), +((r[1]-top)/(bot-top)*100).toFixed(2), +(r[2]/7.94).toFixed(2), +(r[3]/(bot-top)*100).toFixed(2)];
    aviso(`Lendo o fornecedor da faixa ${i+1} de ${rects.length}…`);
    const rec=await reconhecerFornecedor(c2, cardRel);
    faixas.push({fornecedor: rec?.nome || `Faixa ${i+1}`, reconhecido: rec?.como||null, qtd:4, corBalao:'verde', tipo:'cooperado', rect:r, tira:[top,bot-top],
      faixaImg:c2.toDataURL('image/jpeg',0.9), alturaFaixa:bot-top, cardRel});
  }
  await completarComIA(fundo, faixas);
  const nomesFx=faixas.filter(f=>f.reconhecido).map(f=>f.fornecedor);
  const nome= nomesFx.length ? nomesFx.join(', ') : file.name.replace(/\.[^.]+$/,'');
  const pag={id:uid(), nome, fundo, previa:fundo, faixas, hash, hashArquivo:hArq};
  await DB.salvar(pag); minhasPaginas.push(pag);
  if(!naRevista) return true;
  if(!lote) aviso(rects.length? `${rects.length} cards encontrados em "${nome}"` : 'Nenhum card branco encontrado: a página entra só com o fundo');
  usarPaginaEnviada(pag); return true;
}
function usarPaginaEnviada(m){
  const fx=m.faixas.map(d=>{ const f=novaFaixa(d.fornecedor); Object.assign(f,{corBalao:d.corBalao, rect:[...d.rect], tira:d.tira, fundoFaixa:d.faixaImg, alturaFaixa:d.alturaFaixa, cardRel:d.cardRel});
    for(let i=0;i<d.qtd;i++) f.produtos.push({...novoProduto(), nome:'Nome do produto', tipo:d.tipo, exemplo:true}); return f; });
  state.paginas.push({id:uid(),tipo:'produtos',fundo:m.fundo,faixas:fx}); sel={p:state.paginas.length-1,f:fx.length?0:null,x:null}; mudou();
  setTimeout(()=>document.querySelectorAll('.pagina')[sel.p]?.scrollIntoView({behavior:'smooth'}),50);
}

/* ---------- importar planilha ---------- */
const norm = s => String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'_');
const ALIAS = {pagina:['pagina','pag','page'], fornecedor:['fornecedor','marca','faixa'], codigo:['codigo','cod','cod_erp','codigo_erp'],
  descricao:['descricao','produto','nome'], tipo:['tipo','tipo_preco'], preco:['preco','preco_normal','de','preco_de','varejo'],
  preco2:['preco_promo','preco_cooperado','por','preco_por','cooperado'], leveQtd:['leve_qtd','leve','qtd'], leveTotal:['leve_total','leve_por','total'],
  obs:['observacao','obs'], selo:['selo','participante']};
function tipoDe(v, linha){ const t=norm(v);
  if(t.startsWith('coop')) return 'cooperado'; if(t.startsWith('de')||t.includes('por')&&!t.includes('leve')) return 'depor';
  if(t.startsWith('leve')) return 'leve'; if(t.startsWith('uni')) return 'unico';
  if(linha.leveTotal) return 'leve'; if(linha.preco2) return 'cooperado'; return 'unico'; }
$('#inPlanilha').addEventListener('change', async e=>{
  const file=e.target.files[0]; if(!file) return;
  const wb = /\.csv$/i.test(file.name) ? XLSX.read(await file.text(), {type:'string', raw:true}) : XLSX.read(await file.arrayBuffer()); const linhas=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {defval:''});
  if(!linhas.length) return aviso('Planilha vazia');
  const mapa={}; Object.keys(linhas[0]).forEach(h=>{ const n=norm(h); for(const [k,al] of Object.entries(ALIAS)) if(al.includes(n)&&!mapa[k]) mapa[k]=h; });
  if(!mapa.descricao) return aviso('Não achei a coluna "descricao" na planilha');
  const temExemplos = state.paginas.some(p=>p.faixas?.some(f=>f.produtos.some(x=>x.exemplo)));
  const substituir = temExemplos ? false : confirm('Substituir as páginas de produtos atuais pela planilha?\n(OK = substituir, Cancelar = adicionar no fim)');
  const capas = state.paginas.filter(p=>p.tipo==='capa');
  const novas=[]; const porPag={};
  linhas.forEach(l=>{ const g=k=>mapa[k]?String(l[mapa[k]]).trim():'';
    if(!g('descricao')) return;
    const pkey = g('pagina')||'1'; const fnome = g('fornecedor')||'Fornecedor';
    let pg = porPag[pkey]; if(!pg){ pg = porPag[pkey] = {id:uid(), tipo:'produtos', faixas:[]}; novas.push(pg); }
    let fx = pg.faixas.find(f=>f.fornecedor===fnome); if(!fx){ fx=faixaDoModelo(fnome); fx.produtos=[]; pg.faixas.push(fx); }
    const base={preco:g('preco'), preco2:g('preco2'), leveTotal:g('leveTotal')};
    fx.produtos.push({...novoProduto(), codigo:g('codigo'), nome:g('descricao'), tipo:tipoDe(g('tipo'), base),
      preco:g('preco'), preco2:g('preco2'), leveQtd:g('leveQtd'), leveTotal:g('leveTotal'), obs:g('obs'),
      selo: mapa.selo ? !/^(n|nao|0|false)$/i.test(norm(g('selo'))) : true});
  });
  // reaproveita fundo/logo/cor de faixas com o mesmo fornecedor
  const antigas = {}; state.paginas.forEach(p=>p.faixas?.forEach(f=>antigas[f.fornecedor]=f));
  novas.forEach(p=>p.faixas.forEach(f=>{ const a=antigas[f.fornecedor]; if(a){ f.fundo=a.fundo; f.logo=a.logo; f.corFundo=a.corFundo; f.corBalao=a.corBalao; f.lado=a.lado; } }));
  // se já existem faixas com produtos de exemplo do mesmo fornecedor, preenche nelas
  const restantes=[];
  novas.forEach(np=>{ const sobra={...np, faixas:[]};
    np.faixas.forEach(nf=>{ const alvo=state.paginas.flatMap(p=>p.faixas||[]).find(f=>f.fornecedor===nf.fornecedor && f.produtos.some(x=>x.exemplo));
      if(alvo){ alvo.produtos=nf.produtos; } else sobra.faixas.push(nf); });
    if(sobra.faixas.length) restantes.push(sobra); });
  if(restantes.length<novas.length){ state.paginas=[...state.paginas, ...restantes]; }
  else state.paginas = substituir ? [...capas, ...novas] : [...state.paginas, ...novas];
  sel={p:0,f:null,x:null}; e.target.value=''; mudou();
  aviso(`${linhas.length} linhas importadas em ${novas.length} páginas`);
});

/* ---------- salvar / abrir projeto ---------- */
function baixar(blob, nome){ const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=nome; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),4000); }
$('#btSalvar').onclick=()=>baixar(new Blob([JSON.stringify(state)],{type:'application/json'}), `revista-coocerqui-${new Date().toISOString().slice(0,10)}.json`);
$('#inProjeto').addEventListener('change', async e=>{ const f=e.target.files[0]; if(!f) return;
  try{ state=JSON.parse(await f.text()); sel={p:0,f:null,x:null}; mudou(); aviso('Projeto aberto'); }catch(err){ aviso('Arquivo inválido'); } e.target.value=''; });

/* ---------- exportar ---------- */
async function capturar(escala){
  document.body.classList.add('exportando'); const s=sel; sel={p:-1,f:null,x:null}; const mv=document.body.classList.contains('modo-mover'); document.body.classList.remove('modo-mover'); render();
  await document.fonts.ready;
  const canvases=[];
  for(const el of document.querySelectorAll('.pagina')){
    canvases.push(await html2canvas(el,{scale:escala, useCORS:true, backgroundColor:'#ffffff'}));
  }
  document.body.classList.remove('exportando'); sel=s; if(mv) document.body.classList.add('modo-mover'); render(); return canvases;
}
$('#btPdf').onclick=async()=>{
  aviso('Gerando PDF…');
  const cs=await capturar(3);
  const pdf=new jspdf.jsPDF({unit:'mm', format:'a4', compress:true});
  cs.forEach((c,i)=>{ if(i) pdf.addPage(); pdf.addImage(c.toDataURL('image/jpeg',0.95),'JPEG',0,0,210,297); });
  pdf.save('Revista Coocerqui RGB.pdf'); aviso('PDF pronto');
};
$('#btPng').onclick=async()=>{
  aviso('Gerando PNGs…');
  const cs=await capturar(3); const zip=new JSZip();
  cs.forEach((c,i)=>zip.file(`pagina-${String(i+1).padStart(2,'0')}.png`, c.toDataURL('image/png').split(',')[1], {base64:true}));
  baixar(await zip.generateAsync({type:'blob'}), 'Revista Coocerqui PNG.zip'); aviso('PNGs prontos');
};

/* ---------- modo mover: arrastar cards/produtos, redimensionar card, escala da foto ---------- */
let mover=false;
$('#btMover').onclick=()=>{ mover=!mover; document.body.classList.toggle('modo-mover',mover); $('#btMover').textContent = mover?'✏️ Editar: LIGADO':'✏️ Editar'; };
let arr=null;
$('#palco').addEventListener('pointerdown', e=>{
  document.activeElement?.blur?.();
  if(!mover) return;
  const alca=e.target.closest('.alca'), pr=e.target.closest('.prod'), fx=e.target.closest('.faixa.livre');
  const cr=e.target.closest('.faixa.com-img .card-rel');
  if(cr && !pr){ e.preventDefault(); const fel=cr.closest('.faixa'); const f=state.paginas[+fel.dataset.p].faixas[+fel.dataset.f];
    arr={tipo:'cardrel', el:cr, f, x0:e.clientX, y0:e.clientY, r:[...f.cardRel], W:fel.clientWidth, H:fel.clientHeight}; return; }
  if(!alca && !pr && !fx) return;
  e.preventDefault();
  const pg=state.paginas[+(pr||fx||alca.closest('.faixa')).dataset.p];
  if(alca){ const el=alca.closest('.faixa'); const f=pg.faixas[+el.dataset.f]; arr={tipo:'tam', el, f, x0:e.clientX, y0:e.clientY, r:[...f.rect]}; }
  else if(pr && !e.shiftKey){ const p=pg.faixas[+pr.dataset.f].produtos[+pr.dataset.x]; arr={tipo:'prod', el:pr, p, x0:e.clientX, y0:e.clientY, dx:p.dx||0, dy:p.dy||0}; }
  else if(fx){ const f=pg.faixas[+fx.dataset.f]; arr={tipo:'card', el:fx, f, x0:e.clientX, y0:e.clientY, r:[...f.rect]}; }
  if(arr) arr.el.setPointerCapture?.(e.pointerId);
});
window.addEventListener('pointermove', e=>{
  if(!arr) return; const dx=e.clientX-arr.x0, dy=e.clientY-arr.y0;
  if(arr.tipo==='prod'){ arr.p.dx=Math.round(arr.dx+dx); arr.p.dy=Math.round(arr.dy+dy); arr.el.style.transform=`translate(${arr.p.dx}px,${arr.p.dy}px)`; }
  if(arr.tipo==='card'){ const r=arr.f.rect; r[0]=Math.round(arr.r[0]+dx); r[1]=Math.round(arr.r[1]+dy); arr.el.style.left=(r[0]-2)+'px'; arr.el.style.top=(r[1]-2)+'px'; }
  if(arr.tipo==='tam'){ const r=arr.f.rect; r[2]=Math.max(120,Math.round(arr.r[2]+dx)); r[3]=arr.f.cheia&&arr.f.alturaFaixa ? Math.round(r[2]*arr.f.alturaFaixa/794) : Math.max(80,Math.round(arr.r[3]+dy)); arr.el.style.width=(r[2]+4)+'px'; arr.el.style.height=(r[3]+4)+'px'; }
  if(arr.tipo==='cardrel'){ const r=arr.f.cardRel; r[0]=+(arr.r[0]+dx/arr.W*100).toFixed(2); r[1]=+(arr.r[1]+dy/arr.H*100).toFixed(2); arr.el.style.left=r[0]+'%'; arr.el.style.top=r[1]+'%'; }
  arr.mexeu = arr.mexeu || Math.abs(dx)+Math.abs(dy)>3;
});
window.addEventListener('pointerup', ()=>{ if(!arr) return; const m=arr.mexeu; arr=null; if(m){ salvarLocal(); bloquearClique=true; setTimeout(()=>bloquearClique=false,50); render(); } });
let bloquearClique=false;
$('#palco').addEventListener('click', e=>{ if(bloquearClique){ e.stopImmediatePropagation(); } }, true);
$('#palco').addEventListener('wheel', e=>{
  if(!mover) return; const pr=e.target.closest('.prod'); if(!pr) return; e.preventDefault();
  const p=state.paginas[+pr.dataset.p].faixas[+pr.dataset.f].produtos[+pr.dataset.x];
  p.escala=Math.min(2.5,Math.max(0.3,(p.escala||1)*(e.deltaY<0?1.06:1/1.06)));
  const img=pr.querySelector('.foto img'); if(img) img.style.transform=`scale(${p.escala})`; salvarLocal();
},{passive:false});

/* ---------- atalhos de teclado ---------- */
document.addEventListener('keydown', e=>{
  const digitando = e.target.matches('input,textarea,select');
  const ctrl = e.ctrlKey || e.metaKey;
  if(ctrl && !digitando && e.key.toLowerCase()==='z' && !e.shiftKey){ e.preventDefault(); desfazer(); return; }
  if(ctrl && !digitando && (e.key.toLowerCase()==='y' || (e.key.toLowerCase()==='z' && e.shiftKey))){ e.preventDefault(); refazerAcao(); return; }
  if(!digitando && (e.key==='Backspace' || e.key==='Delete')){
    const pg=state.paginas[sel.p]; if(!pg) return;
    if(sel.x!=null && pg.faixas?.[sel.f]?.produtos[sel.x]){ e.preventDefault(); const L=pg.faixas[sel.f].produtos; L.splice(sel.x,1); sel.x = L.length? Math.min(sel.x, L.length-1) : null; mudou(); aviso('Produto apagado (Ctrl+Z desfaz)'); }
    else if(sel.f!=null && pg.faixas?.[sel.f]){ e.preventDefault(); if(confirm('Apagar a faixa inteira "'+pg.faixas[sel.f].fornecedor+'"?')){ pg.faixas.splice(sel.f,1); sel.f=null; mudou(); } }
  }
});

/* faixa nova a partir de uma imagem enviada */
$('#inFaixaNova').addEventListener('change', async e=>{
  const file=e.target.files[0]; if(!file) return; const url=await lerArquivo(file);
  const img=new Image(); img.onload=()=>{
    const pg=state.paginas[sel.p]; const f=novaFaixa(file.name.replace(/\.[^.]+$/,''));
    f.fundoFaixa=url; f.alturaFaixa=Math.round(794*img.naturalHeight/img.naturalWidth); f.cardRel=[30,7,66,86];
    for(let i=0;i<4;i++) f.produtos.push({...novoProduto(), nome:'Nome do produto', exemplo:true});
    if(pg.fundo){ const ys=pg.faixas.filter(x=>x.rect).map(x=>x.rect[1]+x.rect[3]); f.cheia=true; f.rect=[0,Math.max(0,Math.min(1123-f.alturaFaixa, ys.length?Math.max(...ys):0)),794,f.alturaFaixa]; }
    pg.faixas.push(f); sel.f=pg.faixas.length-1; sel.x=null; mudou();
    aviso('Faixa nova adicionada: ajuste o nome, o lado do card e os produtos no painel');
  }; img.src=url; e.target.value='';
});

$('#inPaginaNova').addEventListener('change', async e=>{
  const fs=[...e.target.files].sort((a,b)=>a.name.localeCompare(b.name,'pt',{numeric:true})); e.target.value=''; if(!fs.length) return; $('#galeria').classList.remove('on');
  const destino = await perguntar(fs.length>1?`O que fazer com estas ${fs.length} páginas?`:'O que fazer com esta página?',
    [['exemplos','📁 Só guardar nos exemplos'],['revista','📰 Guardar e colocar na revista']]);
  if(!destino) return aviso('Envio cancelado');
  const naRevista = destino==='revista';
  let ok=0, erros=[];
  for(const [i,f] of fs.entries()){
    if(fs.length>1) aviso(`Subindo página ${i+1} de ${fs.length}…`);
    try{ if(await subirPaginaNova(f, fs.length>1, naRevista)) ok++; }catch(err){ console.error(err); erros.push(f.name); }
  }
  if(!naRevista) aviso(`${ok} de ${fs.length} página(s) guardada(s) nos exemplos (+ Pronta)` + (erros.length?` · não consegui ler: ${erros.join(', ')}`:''));
  else if(fs.length>1) aviso(`${ok} de ${fs.length} páginas adicionadas` + (erros.length?` · não consegui ler: ${erros.join(', ')}`:''));
});

$('#btIA').onclick=()=>{ const m=$('#janelaIA'); m.querySelector('#inChave').value=chaveIA();
  m.querySelectorAll('[name=modoIA]').forEach(r=>r.checked=r.value===modoIA()); m.querySelectorAll('.ia-anthropic').forEach(x=>x.style.display = modoIA()==='anthropic'?'':'none'); m.querySelector('.ia-status').textContent = chaveIA()?'✅ Chave configurada neste navegador':'Nenhuma chave configurada'; m.classList.add('on'); };
$('#janelaIA').addEventListener('click', async e=>{
  const m=$('#janelaIA');
  if(e.target===m || e.target.closest('.ia-fechar')) return m.classList.remove('on');
  if(e.target.name==='modoIA'){ try{ localStorage.setItem('revistaModoIA',e.target.value); }catch(err){} m.querySelectorAll('.ia-anthropic').forEach(x=>x.style.display = e.target.value==='anthropic'?'':'none'); atualizaBtIA(); m.querySelector('.ia-status').textContent=''; return; }
  if(e.target.closest('.ia-testar') && modoIA()==='gratis'){ const st=m.querySelector('.ia-status'); st.textContent='Preparando a IA gratuita…';
    try{ const f=modelos.faixas.find(x=>x.fornecedor==='Heinz'); const im=await carregarImg('modelos/'+f.faixaImg); const c=document.createElement('canvas'); c.width=im.naturalWidth; c.height=im.naturalHeight; c.getContext('2d').drawImage(im,0,0);
      const nome=await lerLogoGratis(c,f.cardRel); st.textContent = nome?`✅ Funcionando! Na faixa da Heinz ela leu: "${nome}"`:'⚠️ A IA rodou, mas não leu a logo'; }
    catch(err){ st.textContent='❌ '+(err.message||err); console.warn(err); } return; }
  if(e.target.closest('.ia-salvar')){ const v=m.querySelector('#inChave').value.trim(); try{ v?localStorage.setItem('revistaChaveIA',v):localStorage.removeItem('revistaChaveIA'); }catch(err){}
    m.querySelector('.ia-status').textContent = v?'✅ Chave salva neste navegador':'Chave removida'; atualizaBtIA(); }
  if(e.target.closest('.ia-testar')){ const st=m.querySelector('.ia-status'); st.textContent='Testando…';
    try{ const pg=modelos.paginas[0]; const im=await carregarImg('modelos/'+pg.fundo); const c=document.createElement('canvas'); c.width=794; c.height=1123; c.getContext('2d').drawImage(im,0,0,794,1123);
      const n=await lerLogosIA(c.toDataURL('image/jpeg',0.85), pg.tiras); st.textContent = n?'✅ Funcionando! Leu: '+n.join(', '):'⚠️ A IA respondeu, mas sem nomes'; }
    catch(err){ st.textContent='❌ '+err.message; } }
});
function atualizaBtIA(){ const m=modoIA(); $('#btIA').textContent = m==='gratis'?'🤖 IA grátis' : m==='anthropic'&&chaveIA()?'🤖 IA ✓':'🤖 IA'; }
atualizaBtIA();

$('#galeria .busca-galeria').addEventListener('input', filtrarGaleria);
$('#galeria .busca-galeria').addEventListener('keydown', e=>{ e.stopPropagation(); if(e.key==='Escape'){ if(e.target.value) limparBusca(); else $('#galeria').classList.remove('on'); } });

registrar();
render();
