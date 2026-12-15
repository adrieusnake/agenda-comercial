{
// Configuração pública do Supabase (a chave publicável pode ficar no código; a segurança vem das regras RLS do banco).
const SUPA_URL='https://rrtlystzcngkgbmczxrj.supabase.co';
const SUPA_KEY='sb_publishable_raSIH6KHCW2N4i7fp9lZFg_cidTIG7s';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parseD=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const addD=(s,n)=>{const d=parseD(s);d.setDate(d.getDate()+n);return ymd(d)};
const DOW=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const CORES=['#ff6b4a','#2f6fed','#8a4fff','#e0a100','#0f9b8e','#d6336c'];
const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const cpfOk=v=>{const d=v.replace(/\D/g,'');if(d.length!==11||/^(\d)\1+$/.test(d))return false;
  for(const n of [9,10]){let s=0;for(let i=0;i<n;i++)s+=+d[i]*(n+1-i);if(((s*10)%11)%10!==+d[n])return false}return true};
const cpfFmt=v=>v.replace(/\D/g,'').slice(0,11).replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d{1,2})$/,'$1-$2');
const telFmt=v=>{const d=v.replace(/\D/g,'').slice(0,11);return d.length<3?d:d.length<8?`(${d.slice(0,2)}) ${d.slice(2)}`:`(${d.slice(0,2)}) ${d.slice(2,d.length-4)}-${d.slice(-4)}`};
// WhatsApp sem custo: links wa.me abrem o WhatsApp com a mensagem pronta; a pessoa só toca em Enviar.
const waNum=v=>{let d=String(v||'').replace(/\D/g,'');if(d.length===10||d.length===11)d='55'+d;return d.length>=12&&d.length<=13?d:''};
const waLink=(num,txt)=>'https://wa.me/'+(num||'')+'?text='+encodeURIComponent(txt);
const toMin=h=>{const[a,b]=h.split(':').map(Number);return a*60+b};
const slots=a=>{const r=[];for(let m=toMin(a.inicio);m+a.dur<=toMin(a.fim);m+=a.dur)r.push(pad(Math.floor(m/60))+':'+pad(m%60));return r};
const ERR={'Invalid login credentials':'E-mail ou senha incorretos.','Email not confirmed':'Confirme seu e-mail antes de entrar. Veja a mensagem que enviamos.','email rate limit exceeded':'Muitos e-mails enviados na última hora. Tente de novo mais tarde.',
  'User already registered':'Já existe um cadastro com esse e-mail. Use “Entrar”.','Database error saving new user':'Não foi possível criar o cadastro. Esse CPF pode já estar cadastrado.'};
const msg=e=>{const m=(e&&(e.message||e.error_description))||String(e);if(/duplicate key.*horarios/.test(m))return 'Esse horário acabou de ser ocupado.';if(/duplicate key.*membros/.test(m))return 'Essa pessoa já está na agenda.';return ERR[m]||m};

const app=document.getElementById('app');
const toast=t=>{const e=document.getElementById('toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>e.classList.remove('on'),2600)};
if(!window.supabase){app.innerHTML='<div class="wrap"><div class="card"><h2>Sem conexão</h2><p class="mut">Não foi possível carregar o app. Verifique a internet e recarregue a página.</p></div></div>';throw new Error('supabase-js indisponível')}
const sb=window.supabase.createClient(SUPA_URL,SUPA_KEY);
const q=async p=>{const{data,error}=await p;if(error)throw error;return data};

let me=null,ags=[],mem=[],perfis={},hs=[],ocup=[],meus=[],clientes=[];
const st={view:'home',ag:null,tab:'horarios',dia:ymd(new Date()),modo:'entrar',tipo:'cliente',aviso:null};
const meuPapel=aid=>{const m=mem.find(m=>m.agenda_id===aid&&m.user_id===me.id&&m.status==='ativo');return m?m.papel:null};
const linkConvite=t=>location.href.split('#')[0]+'#convite-'+t;
const linkAg=a=>location.href.split('#')[0]+'#agenda-'+a.codigo;
const lerHash=()=>{const m=location.hash.match(/^#agenda-([A-Z0-9]{6})$/i),c=location.hash.match(/^#convite-([a-f0-9]{32,64})$/i);
  if(m){ls.set('agc.codigo',m[1].toUpperCase());st.modo='cadastro';st.tipo='cliente'}
  if(c){ls.set('agc.convite',c[1].toLowerCase());st.modo='cadastro';st.tipo='empresa'}
  if(m||c)try{history.replaceState(null,'',location.href.split('#')[0])}catch(e){}};
const ocupado=async(fn,btn)=>{if(btn)btn.disabled=true;try{await fn()}catch(e){toast(msg(e))}finally{if(btn&&btn.isConnected)btn.disabled=false}};

async function carregar(){
  const{data:{user}}=await sb.auth.getUser();
  if(!user){me=null;return render()}
  me=await q(sb.from('perfis').select('*').eq('id',user.id).single());
  const cod=ls.get('agc.codigo');
  if(cod){ls.del('agc.codigo');const id=await q(sb.rpc('entrar_agenda',{c:cod})).catch(e=>{toast(msg(e));return null});
    if(id){st.view='agenda';st.ag=id;st.tab='horarios'}else toast('Código de agenda não encontrado')}
  const tk=ls.get('agc.convite');st.convite=null;
  if(tk){const r=await q(sb.rpc('ver_convite',{t:tk})).catch(()=>[]);if(r&&r[0])st.convite={token:tk,...r[0]};else{ls.del('agc.convite');toast('Convite inválido ou já usado')}}
  await recarregar();
}
async function recarregar(){
  [ags,mem]=await Promise.all([q(sb.from('agendas').select('*').order('nome')),q(sb.from('membros').select('*'))]);
  const ids=[...new Set(mem.map(m=>m.user_id).filter(Boolean))];
  if(ids.length)(await q(sb.from('perfis').select('*').in('id',ids))).forEach(p=>perfis[p.id]=p);
  perfis[me.id]=me;
  const a=ags.find(x=>x.id===st.ag);
  if(st.view==='agenda'&&a&&meuPapel(a.id))await carregarAgenda(a);
  render();
}
async function carregarAgenda(a){
  const ini=addD(st.dia,-parseD(st.dia).getDay()),fim=addD(ini,6),cli=meuPapel(a.id)==='cliente';
  const [h,o]=await Promise.all([q(sb.from('horarios').select('*').eq('agenda_id',a.id).gte('data',ini).lte('data',fim)),cli?q(sb.rpc('ocupados',{a:a.id,de:ini,ate:fim})):Promise.resolve([])]);
  hs=h;ocup=o;
  if(st.tab==='meus')meus=await q(sb.from('horarios').select('*').eq('agenda_id',a.id).eq('cliente_id',me.id).gte('data',ymd(new Date())).order('data').order('hora'));
  if(st.tab==='clientes')clientes=mem.filter(m=>m.agenda_id===a.id&&m.papel==='cliente'&&m.user_id).map(m=>perfis[m.user_id]).filter(Boolean);
}
const abrirAgenda=async(id,tab)=>{st.view='agenda';st.ag=id;st.tab=tab||'horarios';const a=ags.find(x=>x.id===id);if(a)await carregarAgenda(a);render()};

function render(){
  if(st.aviso)return renderAviso();
  if(!me)return renderLogin();
  const ag=ags.find(a=>a.id===st.ag);
  if(st.view==='agenda'&&ag&&meuPapel(ag.id))return renderAgenda(ag);
  st.view='home';renderHome();
}

function renderAviso(){const v=st.aviso;
  app.innerHTML=`<div class="wrap"><div class="card"><h2>${esc(v.titulo)}</h2><p class="mut">${esc(v.texto)}</p>${v.senha?`<form id="nsf"><label for="ns">Nova senha</label><input id="ns" type="password" autocomplete="new-password" minlength="6"><div class="acts"><button class="pri">Salvar nova senha</button></div></form>`:'<div class="acts"><button class="pri" id="ok">Voltar</button></div>'}</div></div>`;
  const ok=document.getElementById('ok');if(ok)ok.onclick=()=>{st.aviso=null;render()};
  const f=document.getElementById('nsf');if(f)f.onsubmit=e=>{e.preventDefault();ocupado(async()=>{const p=document.getElementById('ns').value;if(p.length<6)return toast('A senha precisa ter pelo menos 6 caracteres.');
    await q(sb.auth.updateUser({password:p}));st.aviso=null;toast('Senha alterada');await carregar()},f.querySelector('button'))};
}

function renderLogin(){
  const cad=st.modo==='cadastro',cli=st.tipo==='cliente',cod=ls.get('agc.codigo');
  app.innerHTML=`<div class="hero"><div><h1>Agenda Comercial</h1><p style="margin-top:12px">${ls.get('agc.convite')?'Você recebeu um convite para a equipe de uma agenda. Faça o cadastro ou entre para aceitar.':cod?'Você recebeu o link de uma agenda. Faça o cadastro rápido ou entre para marcar seu horário.':'Um caderno de horários para cada serviço ou empresa. Só quem foi convidado vê cada agenda.'}</p></div>
  <svg viewBox="0 0 420 260" aria-hidden="true"><rect x="40" y="34" width="340" height="210" rx="22" fill="#0a1430"/><rect x="28" y="22" width="340" height="210" rx="22" fill="#fff"/><path d="M28 70V44a22 22 0 0 1 22-22h296a22 22 0 0 1 22 22v26z" fill="#ff6b4a"/><g fill="#14213d" font-family="Sora,sans-serif" font-size="16" font-weight="700"><text x="50" y="108">09:00</text><text x="50" y="152">09:30</text><text x="50" y="196">10:00</text></g><rect x="120" y="88" width="226" height="30" rx="8" fill="#fff1ed"/><rect x="120" y="88" width="6" height="30" fill="#ff6b4a"/><rect x="120" y="132" width="226" height="30" rx="8" fill="none" stroke="#c9d0e0" stroke-dasharray="5 5"/><rect x="120" y="176" width="226" height="30" rx="8" fill="#e7eefc"/><rect x="120" y="176" width="6" height="30" fill="#2f6fed"/><rect x="96" y="6" width="16" height="36" rx="8" fill="#14213d"/><rect x="284" y="6" width="16" height="36" rx="8" fill="#14213d"/></svg></div>
  <div class="wrap"><div class="tabs" role="tablist"><button role="tab" aria-selected="${!cad}" data-m="entrar">Entrar</button><button role="tab" aria-selected="${cad}" data-m="cadastro">Criar cadastro</button></div>
  <form class="card" id="lf" novalidate>
  ${cad?`<h2>Cadastro rápido</h2>${cod?'':`<label>Tipo de conta</label><div class="chk"><label><input type="radio" name="tp" value="cliente" ${cli?'checked':''}>Sou cliente</label><label><input type="radio" name="tp" value="empresa" ${cli?'':'checked'}>Tenho um serviço ou empresa</label></div>`}
  <label for="ln">Nome completo</label><input id="ln" autocomplete="name" placeholder="Nome e sobrenome">
  <label for="le">E-mail</label><input id="le" type="email" autocomplete="email" placeholder="voce@email.com">
  ${cli?`<label for="lt">Telefone</label><input id="lt" type="tel" inputmode="tel" autocomplete="tel" placeholder="(11) 99999-9999">
  <label for="lc">Cidade</label><input id="lc" autocomplete="address-level2" placeholder="Ex.: Campinas">
  <label for="lp">CPF (para emissão da nota de serviço)</label><input id="lp" inputmode="numeric" placeholder="000.000.000-00">`:''}
  <label for="ls">Senha</label><input id="ls" type="password" autocomplete="new-password" placeholder="Mínimo de 6 caracteres">
  ${cli&&!cod?`<label for="lk">Código da agenda (opcional)</label><input id="lk" placeholder="Ex.: A1B2C3" style="text-transform:uppercase">`:''}`
  :`<h2>Entrar</h2><label for="le">E-mail</label><input id="le" type="email" autocomplete="email" placeholder="voce@email.com">
  <label for="ls">Senha</label><input id="ls" type="password" autocomplete="current-password">`}
  <p class="note" id="lerr" role="alert" style="color:var(--acc)"></p>
  <div class="acts">${cad?'':'<button type="button" class="ghost" id="esq">Esqueci a senha</button>'}<button class="pri" type="submit">${cad?'Criar cadastro':'Entrar'}</button></div></form></div>`;
  app.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{st.modo=b.dataset.m;render()});
  app.querySelectorAll('[name=tp]').forEach(b=>b.onchange=()=>{st.tipo=b.value;render()});
  const g=id=>{const e=document.getElementById(id);return e?e.value.trim():''};
  const lt=document.getElementById('lt');if(lt)lt.oninput=()=>lt.value=telFmt(lt.value);
  const lp=document.getElementById('lp');if(lp)lp.oninput=()=>lp.value=cpfFmt(lp.value);
  const err=t=>{document.getElementById('lerr').textContent=t};
  const esq=document.getElementById('esq');if(esq)esq.onclick=()=>ocupado(async()=>{const email=g('le').toLowerCase();if(!email)return err('Digite seu e-mail acima e clique de novo em “Esqueci a senha”.');
    await q(sb.auth.resetPasswordForEmail(email,{redirectTo:location.href.split('#')[0]}));st.aviso={titulo:'Verifique seu e-mail',texto:'Se houver um cadastro com '+email+', enviamos um link para criar uma nova senha.'};render()},esq);
  const form=document.getElementById('lf');
  form.onsubmit=e=>{e.preventDefault();ocupado(async()=>{
    const email=g('le').toLowerCase(),senha=document.getElementById('ls').value;
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return err('Informe um e-mail válido.');
    if(!cad){const{error}=await sb.auth.signInWithPassword({email,password:senha});if(error)return err(msg(error));return}
    const nome=g('ln');if(nome.split(/\s+/).length<2)return err('Informe o nome completo.');
    if(senha.length<6)return err('A senha precisa ter pelo menos 6 caracteres.');
    const d={tipo:cli?'cliente':'empresa',nome};
    if(cli){d.telefone=g('lt');d.cidade=g('lc');d.cpf=cpfFmt(g('lp'));
      if(d.telefone.replace(/\D/g,'').length<10)return err('Informe o telefone com DDD.');
      if(!d.cidade)return err('Informe a cidade.');
      if(!cpfOk(d.cpf))return err('CPF inválido. Confira os números.');
      if(g('lk'))ls.set('agc.codigo',g('lk').toUpperCase())}
    const{data,error}=await sb.auth.signUp({email,password:senha,options:{data:d,emailRedirectTo:location.href.split('#')[0]}});
    if(error)return err(msg(error));
    if(!data.session){st.modo='entrar';st.aviso={titulo:'Confirme seu e-mail',texto:'Enviamos um link de confirmação para '+email+'. Abra o link para ativar o cadastro e depois entre com sua senha.'};render()}
  },form.querySelector('[type=submit]'))};
}

function top(title,back){return `<div class="top">${back?'<button id="back" aria-label="Voltar">←</button>':''}<b>${esc(title)}</b><button id="sair" title="Sair">Sair</button></div>`}
function bindTop(){const b=document.getElementById('back');if(b)b.onclick=()=>{st.view='home';render()};document.getElementById('sair').onclick=()=>ocupado(async()=>{await sb.auth.signOut();me=null;st.view='home';render()})}

function renderHome(){
  const minhas=ags.filter(a=>meuPapel(a.id)),cv=st.convite;
  app.innerHTML=top('Agenda Comercial')+`<div class="wrap">
  <div class="row" style="margin-bottom:16px"><div class="grow"><h1>Suas agendas</h1><p class="mut" style="margin:6px 0 0">Conectado como ${esc(me.nome)} · ${esc(me.email)}</p></div>${me.tipo==='empresa'?'<button class="pri" id="nova">+ Nova agenda</button>':''}</div>
  ${cv?`<div class="card inv"><h3>Convite para “${esc(cv.nome)}”</h3><p class="mut">Você foi convidado como ${esc(cv.papel)} (${esc(cv.servico)}).</p><div class="row"><button class="pri" id="cvac">Aceitar</button><button id="cvrc">Agora não</button></div></div>`:''}
  ${minhas.length?minhas.map(a=>`<button class="card ag" data-ag="${esc(a.id)}"><span class="dot" style="background:${esc(a.cor)}"></span><span class="grow"><h3>${esc(a.nome)}</h3><span class="mut">${esc(a.servico)}</span></span><span class="pill">${esc(meuPapel(a.id))}</span></button>`).join('')
  :`<div class="card empty"><h3>Nenhuma agenda ainda</h3><p>${me.tipo==='empresa'?'Crie a primeira agenda do seu serviço.':'Use o link ou o código que a empresa enviou para entrar na agenda.'}</p></div>`}
  <form class="card row" id="kf"><div class="grow"><label for="kc" style="margin-top:0">Recebeu um código de agenda?</label><input id="kc" placeholder="Ex.: A1B2C3" style="text-transform:uppercase"></div><button style="align-self:end">Entrar na agenda</button></form>
  <p class="note">Cada agenda é um espaço privado: só aparece para quem é membro dela. Clientes veem apenas os próprios horários.</p>
  <div class="card" id="inst" hidden><h3>Instalar no celular</h3><p class="mut">Adicione a Agenda à tela inicial para abrir como app.</p><button class="pri" id="instb">Instalar</button></div>
  <details class="card"><summary><b>Como instalar no smartphone</b></summary><p class="mut">Android (Chrome): menu ⋮ → “Instalar app”. iPhone (Safari): botão Compartilhar → “Adicionar à Tela de Início”.</p></details></div>`;
  bindTop();
  app.querySelectorAll('[data-ag]').forEach(b=>b.onclick=()=>ocupado(()=>{st.dia=ymd(new Date());return abrirAgenda(b.dataset.ag)},b));
  const cvac=document.getElementById('cvac');if(cvac){cvac.onclick=()=>ocupado(async()=>{const id=await q(sb.rpc('aceitar_convite',{t:cv.token}));ls.del('agc.convite');st.convite=null;toast('Convite aceito');await recarregar();await abrirAgenda(id)},cvac);
    document.getElementById('cvrc').onclick=()=>{ls.del('agc.convite');st.convite=null;render()}}
  const nv=document.getElementById('nova');if(nv)nv.onclick=()=>formAgenda();
  const kf=document.getElementById('kf');kf.onsubmit=e=>{e.preventDefault();ocupado(async()=>{const v=document.getElementById('kc').value.trim().toUpperCase();if(!v)return;
    const id=await q(sb.rpc('entrar_agenda',{c:v}));if(!id)return toast('Código de agenda não encontrado');await recarregar();await abrirAgenda(id);toast('Você entrou na agenda')},kf.querySelector('button'))};
  if(window.__inst){const c=document.getElementById('inst');c.hidden=false;document.getElementById('instb').onclick=async()=>{window.__inst.prompt();await window.__inst.userChoice;window.__inst=null;c.hidden=true}}
}

function renderAgenda(a){
  const papel=meuPapel(a.id),dono=papel==='dono',cli=papel==='cliente';
  const tabs=cli?[['horarios','Horários'],['meus','Meus horários']]:[['horarios','Horários'],['membros','Equipe'],['clientes','Clientes'],...(dono?[['ajustes','Ajustes']]:[])];
  if(!tabs.some(t=>t[0]===st.tab))st.tab='horarios';
  let body='';
  if(st.tab==='horarios'){
    const ini=addD(st.dia,-parseD(st.dia).getDay()),days=[...Array(7)].map((_,i)=>addD(ini,i));
    const d=parseD(st.dia),aberto=a.dias.includes(d.getDay());
    const dia=hs.filter(h=>h.data===st.dia),oc=new Set(ocup.filter(o=>o.data===st.dia).map(o=>o.hora));
    const lista=aberto?slots(a):[];dia.forEach(h=>{if(!lista.includes(h.hora))lista.push(h.hora)});lista.sort();
    body=`<div class="row"><button id="pv" aria-label="Semana anterior">‹</button><b class="grow" style="text-align:center">${d.getDate()} de ${MES[d.getMonth()]} de ${d.getFullYear()}</b><button id="nx" aria-label="Próxima semana">›</button></div>
    <div class="days">${days.map(x=>{const dd=parseD(x);return `<button data-dia="${x}" class="${x===st.dia?'on':''} ${a.dias.includes(dd.getDay())?'':'off'}"><small>${DOW[dd.getDay()]}</small>${dd.getDate()}</button>`}).join('')}</div>
    <div class="card" style="padding:4px 16px">${lista.length?lista.map(t=>{const h=dia.find(x=>x.hora===t);const passado=st.dia+t<ymd(new Date())+pad(new Date().getHours())+':'+pad(new Date().getMinutes());
      return `<div class="slot"><div class="t">${t}</div><div class="b">${h?`<button class="bk" data-h="${esc(h.id)}"><strong>${esc(h.cliente)}</strong><span class="mut">${esc(h.obs||a.servico)}${cli?' · seu horário':''}</span></button>`:oc.has(t)?'<span class="pill">Ocupado</span>':passado?'<span class="pill">Encerrado</span>':`<button class="free" data-novo="${t}">Livre · marcar</button>`}</div></div>`}).join(''):`<div class="empty">Fechado neste dia.</div>`}</div>
    ${cli?'':`<p class="note">${dia.length} de ${slots(a).length} horários ocupados · atendimentos de ${a.dur} min, ${esc(a.inicio)} às ${esc(a.fim)}.</p>`}`;
  }else if(st.tab==='meus'){
    body=`<div class="card">${meus.length?meus.map(h=>{const d=parseD(h.data);return `<div class="row" style="padding:10px 0;border-bottom:1px solid var(--line)"><div class="grow"><b>${DOW[d.getDay()]}, ${d.getDate()} de ${MES[d.getMonth()]} às ${esc(h.hora)}</b><div class="mut">${esc(h.obs||a.servico)}</div></div><button data-ir="${esc(h.data)}">Ver</button></div>`}).join(''):'<div class="empty">Você ainda não tem horários marcados. Escolha um horário livre na aba Horários.</div>'}</div>`;
  }else if(st.tab==='clientes'){
    const n=clientes.length;
    body=`<div class="card"><h3>Link para clientes</h3><p class="mut">Envie este link ou o código <b>${esc(a.codigo)}</b>. Quem abrir faz o cadastro rápido e já pode marcar horário.</p><div class="row"><input id="lk" readonly value="${esc(linkAg(a))}" class="grow" style="width:auto"><button id="cp">Copiar link</button></div></div>
    <div class="card"><h3>${n} cliente${n===1?'':'s'} cadastrado${n===1?'':'s'}</h3>${n?`<table style="width:100%;border-collapse:collapse;margin-top:8px" class="stack"><thead><tr style="text-align:left"><th>Nome</th><th>Telefone</th><th>Cidade</th><th>CPF</th><th>E-mail</th></tr></thead><tbody>${clientes.map(u=>`<tr style="border-top:1px solid var(--line)"><td data-l="Nome"><b>${esc(u.nome)}</b></td><td data-l="Telefone" style="white-space:nowrap">${waNum(u.telefone)?`<a href="${esc(waLink(waNum(u.telefone),'Olá, '+u.nome.split(' ')[0]+'! Aqui é da '+a.nome+'.'))}" target="_blank" rel="noopener" title="Conversar no WhatsApp">${esc(u.telefone)} 💬</a>`:esc(u.telefone)}</td><td data-l="Cidade">${esc(u.cidade)}</td><td data-l="CPF" style="white-space:nowrap">${esc(u.cpf)}</td><td data-l="E-mail">${esc(u.email)}</td></tr>`).join('')}</tbody></table>`:'<div class="empty">Nenhum cliente ainda. Compartilhe o link acima.</div>'}</div>
    <p class="note">CPF e cidade ficam visíveis só para a equipe desta agenda, para emissão da nota de serviço.</p>`;
  }else if(st.tab==='membros'){
    const ms=mem.filter(m=>m.agenda_id===a.id&&m.papel!=='cliente');
    body=`<div class="card">${ms.map(m=>{const u=m.user_id&&perfis[m.user_id];return `<div class="row" style="padding:10px 0;border-bottom:1px solid var(--line);flex-wrap:wrap"><div class="grow"><b>${esc(u?u.nome:(m.para||'Convite'))}</b><div class="mut">${m.status==='pendente'?'Ainda não abriu o link do convite':esc(m.email)}</div></div><span class="pill">${esc(m.papel)}</span>${m.status==='pendente'&&m.token?`<span class="pill">convite pendente</span><a class="btn" href="${esc(waLink('','Você foi convidado para a equipe da agenda '+a.nome+'. Abra o link para entrar: '+linkConvite(m.token)))}" target="_blank" rel="noopener">WhatsApp</a><button type="button" data-cpc="${esc(m.token)}">Copiar link</button>`:''}${dono&&m.user_id!==me.id?`<button class="ghost" data-rm="${esc(m.email)}" data-nm="${esc(u?u.nome:(m.para||'este convite'))}">Remover</button>`:''}</div>`}).join('')}</div>
    ${dono?`<form class="card" id="cf"><h3>Convidar para a equipe</h3><label for="ce">Nome de quem você vai convidar</label><input id="ce" required placeholder="Ex.: Maria (recepção)"><label for="cpap">Papel</label><select id="cpap"><option value="equipe">Equipe: vê e marca horários</option><option value="dono">Dono: também convida e ajusta</option></select><div class="acts"><button class="pri">Criar convite</button></div><p class="note">O app gera um link de convite. Envie pelo WhatsApp (ou copie o link). Quem abrir o link e entrar na conta passa a fazer parte da equipe. O link vale uma vez.</p></form>`:'<p class="note">Só os donos da agenda podem convidar ou remover membros.</p>'}`;
  }else{
    body=`<form class="card" id="af">${campos(a)}<div class="acts"><button type="button" id="del" class="ghost">Excluir agenda</button><button class="pri">Salvar</button></div></form>`;
  }
  app.innerHTML=top(a.nome,true)+`<div class="wrap"><div class="row"><span class="dot" style="background:${esc(a.cor)};height:40px"></span><div class="grow"><h2>${esc(a.nome)}</h2><span class="mut">${esc(a.servico)} · você é ${esc(papel)}</span></div></div>
  <div class="tabs" role="tablist">${tabs.map(t=>`<button role="tab" aria-selected="${st.tab===t[0]}" data-tab="${t[0]}">${t[1]}</button>`).join('')}</div>${body}</div>`;
  bindTop();
  const muda=(fn,btn)=>ocupado(async()=>{fn();await carregarAgenda(a);render()},btn);
  app.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>muda(()=>st.tab=b.dataset.tab,b));
  app.querySelectorAll('[data-dia]').forEach(b=>b.onclick=()=>{st.dia=b.dataset.dia;render()});
  const pv=document.getElementById('pv');if(pv){pv.onclick=()=>muda(()=>st.dia=addD(st.dia,-7),pv);const nx=document.getElementById('nx');nx.onclick=()=>muda(()=>st.dia=addD(st.dia,7),nx)}
  app.querySelectorAll('[data-ir]').forEach(b=>b.onclick=()=>muda(()=>{st.dia=b.dataset.ir;st.tab='horarios'},b));
  app.querySelectorAll('[data-novo]').forEach(b=>b.onclick=()=>formHorario(a,{hora:b.dataset.novo}));
  app.querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>formHorario(a,hs.find(h=>h.id===b.dataset.h)));
  const cpb=document.getElementById('cp');if(cpb)cpb.onclick=async()=>{try{await navigator.clipboard.writeText(linkAg(a));toast('Link copiado')}catch(e){document.getElementById('lk').select();toast('Selecione e copie o link')}};
  app.querySelectorAll('[data-cpc]').forEach(b=>b.onclick=async()=>{try{await navigator.clipboard.writeText(linkConvite(b.dataset.cpc));toast('Link do convite copiado')}catch(e){prompt('Copie o link do convite:',linkConvite(b.dataset.cpc))}});
  app.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>confirmar('Remover '+b.dataset.nm+' desta agenda?',async()=>{await q(sb.from('membros').delete().eq('agenda_id',a.id).eq('email',b.dataset.rm));await recarregar()}));
  const cf=document.getElementById('cf');if(cf)cf.onsubmit=e=>{e.preventDefault();ocupado(async()=>{const para=document.getElementById('ce').value.trim();if(!para)return toast('Informe o nome de quem você vai convidar');
    const t=[...crypto.getRandomValues(new Uint8Array(20))].map(x=>x.toString(16).padStart(2,'0')).join('');
    await q(sb.from('membros').insert({agenda_id:a.id,email:'convite:'+t,token:t,para,papel:document.getElementById('cpap').value,status:'pendente'}));toast('Convite criado. Envie o link pelo WhatsApp.');await recarregar()},cf.querySelector('.pri'))};
  const af=document.getElementById('af');if(af){af.onsubmit=e=>{e.preventDefault();ocupado(async()=>{const v=lerCampos();if(!v.nome)return toast('Dê um nome à agenda');await q(sb.from('agendas').update(v).eq('id',a.id));toast('Agenda salva');await recarregar()},af.querySelector('.pri'))};
    document.getElementById('del').onclick=()=>confirmar('Excluir “'+a.nome+'” e todos os horários? Isso não pode ser desfeito.',async()=>{await q(sb.from('agendas').delete().eq('id',a.id));st.view='home';toast('Agenda excluída');await recarregar()})}
}

function campos(a){a=a||{nome:'',servico:'',cor:CORES[ags.length%CORES.length],inicio:'09:00',fim:'18:00',dur:30,dias:[1,2,3,4,5]};
  return `<label for="fn">Nome da agenda</label><input id="fn" required value="${esc(a.nome)}" placeholder="Ex.: Studio de Pilates">
  <label for="fs">Serviço</label><input id="fs" value="${esc(a.servico)}" placeholder="Ex.: Aulas individuais">
  <div class="row"><div class="grow"><label for="fi">Abre</label><input id="fi" type="time" value="${esc(a.inicio)}"></div><div class="grow"><label for="ff">Fecha</label><input id="ff" type="time" value="${esc(a.fim)}"></div><div class="grow"><label for="fd">Duração</label><select id="fd">${[15,20,30,45,60,90].map(n=>`<option ${n==a.dur?'selected':''} value="${n}">${n} min</option>`).join('')}</select></div></div>
  <label>Dias de atendimento</label><div class="chk">${DOW.map((n,i)=>`<label><input type="checkbox" name="dw" value="${i}" ${a.dias.includes(i)?'checked':''}>${n}</label>`).join('')}</div>
  <label>Cor</label><div class="chk">${CORES.map(c=>`<label><input type="radio" name="cor" value="${c}" ${c===a.cor?'checked':''}><span class="dot" style="background:${c};width:22px;height:22px"></span></label>`).join('')}</div>`}
function lerCampos(){const g=id=>document.getElementById(id).value;
  return{nome:g('fn').trim(),servico:g('fs').trim()||'Atendimento',inicio:(g('fi')||'09:00').slice(0,5),fim:(g('ff')||'18:00').slice(0,5),dur:+g('fd'),
    dias:[...document.querySelectorAll('[name=dw]:checked')].map(x=>+x.value),cor:(document.querySelector('[name=cor]:checked')||{}).value||CORES[0]}}

const dlg=document.getElementById('dlg'),dlgf=document.getElementById('dlgf');
function abrir(html,onok,extra){dlgf.innerHTML=html;
  dlgf.onsubmit=e=>{e.preventDefault();ocupado(async()=>{if(await onok()!==false)dlg.close()},dlgf.querySelector('.pri'))};
  dlgf.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>dlg.close());if(extra)extra();dlg.showModal()}
function confirmar(m,ok){abrir(`<h3>${esc(m)}</h3><div class="acts"><button type="button" data-x>Cancelar</button><button class="pri">Confirmar</button></div>`,ok)}
function formAgenda(){abrir(`<h2>Nova agenda</h2>${campos()}<div class="acts"><button type="button" data-x>Cancelar</button><button class="pri">Criar</button></div>`,async()=>{
  const v=lerCampos();if(!v.nome){toast('Dê um nome à agenda');return false}
  const id=crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^Math.random()*16>>c/4).toString(16));
  await q(sb.from('agendas').insert({id,...v}));await recarregar();await abrirAgenda(id,'clientes');toast('Agenda criada. Compartilhe o link com seus clientes.')})}
function formHorario(a,h){const novo=!h.id,cli=meuPapel(a.id)==='cliente';
  if(cli&&novo)h={...h,cliente:me.nome,contato:me.telefone||me.email};
  const autor=h.por&&perfis[h.por];
  abrir(`<h2>${novo?'Marcar horário':'Horário marcado'}</h2><p class="mut">${esc(a.nome)} · ${parseD(st.dia).getDate()} de ${MES[parseD(st.dia).getMonth()]} às ${esc(h.hora)}${!novo&&autor?' · marcado por '+esc(autor.nome):''}</p>
  <label for="hc">Cliente</label><input id="hc" required value="${esc(h.cliente)}" placeholder="Nome do cliente" ${cli?'readonly':''}>
  <label for="ht">Contato</label><input id="ht" value="${esc(h.contato)}" placeholder="Telefone ou e-mail">
  <label for="ho">Observação</label><textarea id="ho" rows="2" placeholder="${esc(a.servico)}">${esc(h.obs)}</textarea>
  ${!novo&&!cli&&waNum(h.contato)?(()=>{const d=parseD(h.data),quando=`${DOW[d.getDay()]}, ${d.getDate()} de ${MES[d.getMonth()]} às ${h.hora}`,n=String(h.cliente).split(' ')[0];
    return `<div class="row" style="margin-top:12px;flex-wrap:wrap"><a class="btn" target="_blank" rel="noopener" href="${esc(waLink(waNum(h.contato),`Olá, ${n}! Confirmando seu horário na ${a.nome}: ${quando}. Responda SIM para confirmar.`))}">💬 Confirmar pelo WhatsApp</a><a class="btn" target="_blank" rel="noopener" href="${esc(waLink(waNum(h.contato),`Olá, ${n}! Lembrete: seu horário na ${a.nome} é ${quando}. Até lá!`))}">💬 Lembrete</a></div>`})():''}
  <div class="acts">${novo?'':'<button type="button" class="ghost" id="hx">Cancelar horário</button>'}<button type="button" data-x>Fechar</button><button class="pri">${novo?'Marcar':'Salvar'}</button></div>`,async()=>{
    const v={cliente:document.getElementById('hc').value.trim(),contato:document.getElementById('ht').value.trim(),obs:document.getElementById('ho').value.trim()};
    if(!v.cliente){toast('Informe o nome do cliente');return false}
    try{if(novo){await q(sb.from('horarios').insert({agenda_id:a.id,data:st.dia,hora:h.hora,por:me.id,...(cli?{cliente_id:me.id}:{}),...v}));toast('Horário marcado')}
    else{await q(sb.from('horarios').update(v).eq('id',h.id));toast('Horário atualizado')}}
    catch(e){toast(msg(e));await carregarAgenda(a);render();return}
    await carregarAgenda(a);render()},
  ()=>{const x=document.getElementById('hx');if(x)x.onclick=()=>ocupado(async()=>{await q(sb.from('horarios').delete().eq('id',h.id));dlg.close();toast('Horário cancelado');await carregarAgenda(a);render()},x)})}

window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();window.__inst=e;if(me&&st.view==='home')render()});
window.addEventListener('hashchange',()=>{lerHash();if(me)carregar().catch(e=>toast(msg(e)));else render()});
try{if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){}
lerHash();
let ultimo=null;
sb.auth.onAuthStateChange((ev,s)=>{
  if(ev==='PASSWORD_RECOVERY'){st.aviso={titulo:'Criar nova senha',texto:'Digite a nova senha da sua conta.',senha:true};return setTimeout(render)}
  const uidAtual=s&&s.user?s.user.id:null;if(uidAtual===ultimo&&ev!=='INITIAL_SESSION')return;ultimo=uidAtual;
  setTimeout(()=>carregar().catch(e=>{app.innerHTML=`<div class="wrap"><div class="card"><h2>Não foi possível carregar</h2><p class="mut">${esc(msg(e))}</p><button class="pri" onclick="location.reload()">Tentar de novo</button></div></div>`}))});
}
