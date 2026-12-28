'use strict';
const app = document.querySelector('#app');
const input = document.querySelector('#q');
const viaServer = ['http:', 'https:'].includes(location.protocol);
const launchHint = 'Для просмотра товаров распакуйте весь архив на компьютере с Windows и запустите «Запустить каталог.cmd». Оставьте окно сервера открытым.';
const brands = Object.entries(CATALOG);
const models = brands.flatMap(([b, brand]) => Object.entries(brand.models).map(([m, model]) => ({b, m, brand, model})));
const arrow = '<svg class="arrow" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const years = g => g.end ? `${g.start}–${g.end}` : `с ${g.start}`;
const fullName = g => g.name.replace(/(\d+) пок\./g, '$1-е поколение');
const plural = (n, one, few, many) => n + ' ' + (n%100 >= 11 && n%100 <= 14 ? many : n%10 === 1 ? one : [2,3,4].includes(n%10) ? few : many);
const norm = v => v.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]/g, '');
const image = (path, alt='') => `<img loading="lazy" src="assets/${path}" alt="${esc(alt)}">`;
const logo = b => image('brands/'+b+'.jpg');
const photo = gen => image('cars/'+gen.img+'.jpg', fullName(gen));
function crumbs(items) {
  return `<div class="crumbs">${[['Марки','#/'],...items].map(([label, link]) => link ? `<a href="${link}">${esc(label)}</a>` : `<span>${esc(label)}</span>`).join('<i> / </i>')}</div>`;
}
function title(label, count='') {
  return `<h2>${esc(label)}${count !== '' ? `<sup>${count}</sup>` : ''}</h2>`;
}
function tabs(options) {
  return `<div class="tabs">${options.map(([id,label],i)=>`<button data-filter="${id}" aria-pressed="${!i}">${esc(label)}</button>`).join('')}</div>`;
}
function brandCard([b, brand]) {
  const count = Object.keys(brand.models).length;
  return `<a class="brand card" href="#/brand/${b}"><div class="emblem">${logo(b)}</div><div class="caption"><div><strong>${esc(brand.name)}</strong><small>${plural(count,'модель','модели','моделей')}</small></div>${arrow}</div></a>`;
}
function home() {
  const popular = ['lada-vaz','kia','hyundai','toyota','volkswagen','ford','bmw','audi','renault','nissan','chevrolet','skoda'];
  app.innerHTML = `<div class="hero"><div class="wrap">
    <div class="eyebrow">По автомобилю</div>
    <h1>Подбор<br>ламп<span>.</span></h1>
    <div class="stats">${brands.length} марок <i></i> ${models.length} моделей <i></i> ${models.reduce((n,x)=>n+x.model.gens.length,0)} вариантов кузова</div>
  </div></div>
  <div class="wrap"><div class="row">${title('Выберите марку')}${tabs([['all','Все марки'],['top','Популярные']])}</div><div class="grid brands"></div></div>`;
  const show = id => app.querySelector('.grid').innerHTML = (id==='top' ? popular.map(b=>[b,CATALOG[b]]) : brands).map(brandCard).join('');
  show('all');
  bindTabs(show);
}
function bindTabs(update) {
  const group = app.querySelector('.tabs');
  if (!group) return;
  group.onclick = e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    for (const child of group.children) child.setAttribute('aria-pressed',String(child===btn));
    update(btn.dataset.filter);
  };
}
function carCard(link, name, subtitle, gen) {
  return `<a class="card car" href="${link}"><div class="picture">${photo(gen)}</div><div class="caption"><div><strong>${esc(name)}</strong><small>${esc(subtitle)}</small></div>${arrow}</div></a>`;
}
function modelCard({b,m,brand,model}, search=false) {
  return carCard(`#/model/${b}/${m}`,(search ? brand.name+' ' : '')+model.name,plural(model.gens.length,'вариант','варианта','вариантов'),model.gens[0]);
}
function brandPage(b, brand) {
  const list = models.filter(x=>x.b===b);
  return `${crumbs([[brand.name]])}<div class="heading"><div class="mini">${logo(b)}</div><h1>${esc(brand.name)}</h1></div>
    <div class="row">${title('Выберите модель',list.length)}</div><div class="grid cars">${list.map(x=>modelCard(x)).join('')}</div>`;
}
function modelPage(b,m,brand,model,year) {
  const list = model.gens;
  const min = Math.min(...list.map(g=>g.start));
  const max = Math.max(...list.map(g=>g.end||new Date().getFullYear()));
  const available = Array.from({length:max-min+1},(_,i)=>max-i).filter(y=>list.some(g=>y>=g.start && (!g.end || y<=g.end)));
  if (!available.includes(year)) year=0;
  const filtered = list.filter(g=>!year || (year>=g.start && (!g.end || year<=g.end)));
  return `${crumbs([[brand.name,'#/brand/'+b],[model.name]])}
    <div class="heading"><div class="mini">${logo(b)}</div><h1>${esc(brand.name+' '+model.name)}</h1></div>
    <div class="row">${title('Поколение и кузов',filtered.length)}
    <label class="year">Год выпуска <select id="year"><option value="">Все годы</option>${available.map(y=>`<option ${y===year?'selected':''}>${y}</option>`).join('')}</select></label></div>
    <div class="grid cars">${filtered.map(g=>carCard(`#/gen/${b}/${m}/${g.id}${year?'?year='+year:''}`,fullName(g),years(g),g)).join('')}</div>
    ${list.some(g=>!g.end)?'<p class="hint">Если указан только год начала выпуска, сверьте поколение по фото и коду кузова.</p>':''}`;
}
const zones = {
  front: [1,2,13,3,6,11,9,25,15],
  rear: [10,7,14,26,17,12,18,5],
  other: [20,23,19,21,22,27,24]
};
const zoneNames = {front:'Передние',rear:'Задние',other:'Салон и прочее'};
const techNames = {29:'Галогеновые лампы',36:'Светодиоды',28:'Штатный ксенон',912:'LED-оптика'};
function bulbImage(type) {
  const bulb=BULBS[type];
  return bulb?.img ? image('lamps/'+bulb.img+'.jpg',type) : '<span class="no-photo">Нет фото</span>';
}
function specs(g,year) {
  // The earlier catalog covers only some years and trims. Keep its references separate.
  return (g.notes||[]).filter(([,range])=>{
    const [from,to]=range.split('—');
    return !year || (year>=Number(from) && (!Number(to)||year<=Number(to)));
  }).map(([variant,range,rows])=>`<details class="spec" open>
    <summary>Маркировки ламп · ${esc(variant)} · ${esc(range)}</summary>
    <p class="hint">Уточните исполнение фары перед покупкой.</p>
    <div class="grid sizes">${rows.map(([label,code,note])=>{
      const types = code.split(', ').map(x=>x.split(' ')[0]);
      return `<div class="size"><div class="thumbnails">${types.map(bulbImage).join('')}</div>
        <div><small>${esc(label)}</small><b>${esc(code)}</b>${note?`<small>${esc(note)}</small>`:''}</div></div>`;
    }).join('')}</div></details>`).join('');
}
function genPage(b,m,brand,model,g,year) {
  const car=brand.name+' '+model.name;
  const path=`/cars/${b}/${m}/${g.id}`;
  const back=`#/model/${b}/${m}${year?'?year='+year:''}`;
  const groups=Object.entries(zones).map(([id,keys])=>[id,keys.filter(k=>g.places[k])]).filter(([,keys])=>keys.length);
  const option=(key,t)=>{
    const products=typeof t==='number' ? `${path}/${key}/${t}.html` : '';
    return `<button data-products="${esc(products)}">${esc(techNames[t]||t)}</button>`;
  };
  let hint='Варианты освещения зависят от комплектации.';
  if (!groups.length) hint='Для этого кузова пока нет перечня ламп.';
  else if (Object.values(g.places).flat().some(Number.isInteger)) {
    hint=viaServer?'Нажмите на тип лампы, чтобы посмотреть фото и артикулы.':launchHint;
  }
  const position=(key,zone)=>`<article class="place" data-zone="${zone}">
      <div class="symbol">${image('places/'+key+'.png')}</div>
      <div><h3>${esc(PLACES[key])}</h3><div class="links">${g.places[key].map(t=>option(key,t)).join('')}</div></div></article>`;
  return `${crumbs([[brand.name,'#/brand/'+b],[model.name,back],[fullName(g)]])}
    <div class="selected"><div class="picture">${photo(g)}</div><div><h1>${esc(car)}</h1><p>${esc(fullName(g))} · ${year || years(g)}</p><a href="${back}">← Другой кузов или год</a></div></div>
    ${specs(g,year)}
    <div class="row">${title('Лампы по назначению',Object.keys(g.places).length)}
    ${groups.length>1?tabs([['all','Все'],...groups.map(([id])=>[id,zoneNames[id]])]):''}</div>
    <p class="hint">${hint}</p>
    <div class="grid positions">${groups.map(([id,keys])=>keys.map(k=>position(k,id)).join('')).join('')}</div>`;
}
function bulbCard([name,bulb]) {
  return `<button class="card bulb" data-bulb="${esc(name)}"><span class="picture">${bulbImage(name)}</span>
  <span class="caption"><span><strong>${esc(name)}</strong>${bulb.base?`<small>Цоколь ${esc(bulb.base)}</small>`:''}</span>${arrow}</span></button>`;
}
function results(query) {
  const terms=query.toLowerCase().split(/\s+/).map(norm).filter(Boolean);
  const match=s=>terms.length && terms.every(t=>s.split(/[\s,()]+/).some(word=>norm(word).startsWith(t)) || norm(s).startsWith(t));
  const matchBrands=brands.filter(([b,brand])=>match(brand.name+' '+brand.alt+' '+b));
  const matchModels=models.filter(({b,brand,model})=>match([b,brand.name,brand.alt,model.name,model.alt,...model.gens.map(g=>g.name)].join(' ')));
  const matchLamps=Object.entries(BULBS).filter(([name,obj])=>match(name+' '+obj.base));
  function section(label,cls,items,card) {
    return items.length?`<div class="row">${title(label,items.length)}</div><div class="grid ${cls}">${items.map(x=>card(x)).join('')}</div>`:'';
  }
  const hits=section('Марки','brands',matchBrands,brandCard)+section('Модели','cars',matchModels,x=>modelCard(x,true))+section('Лампы','bulbs',matchLamps,bulbCard);
  return crumbs([['Поиск']])+`<h1>Поиск «${esc(query)}»</h1>`+(hits||'<p class="hint">Совпадений нет. Попробуйте другую марку, модель или маркировку лампы.</p>');
}
function route() {
  const [path,params]=location.hash.slice(1).split('?');
  let parts;
  try { parts=path.replace(/^\//,'').split('/').map(decodeURIComponent); } catch {parts=[];}
  const [page,rawB,rawM,id]=parts;
  const b=Object.hasOwn(CATALOG,rawB)?rawB:brands.find(([,v])=>v.name===rawB)?.[0];
  const brand=CATALOG[b];
  const m=brand && (Object.hasOwn(brand.models,rawM)?rawM:Object.keys(brand.models).find(k=>brand.models[k].name===rawM));
  const model=brand?.models[m];
  const g=model?.gens.find(x=>x.id===id);
  const year=Number(new URLSearchParams(params).get('year'))||0;
  let content='';
  input.value=page==='search'?rawB||'':'';
  for(const a of document.querySelectorAll('nav a')) a.classList.toggle('active',a.id===(page==='types'?'types':'brands'));
  if(page==='types') content=crumbs([['Типы ламп']])+'<h1>Типы ламп</h1><div class="grid bulbs library">'+Object.entries(BULBS).map(bulbCard).join('')+'</div>';
  else if(page==='search' && input.value.trim()) content=results(input.value);
  else if(page==='gen' && g) content=genPage(b,m,brand,model,g,year>=g.start&&year<=(g.end||new Date().getFullYear())?year:0);
  else if(model) content=modelPage(b,m,brand,model,year);
  else if(brand) content=brandPage(b,brand);
  if(content) {
    app.innerHTML=`<div class="wrap inner">${content}</div>`;
    const select=app.querySelector('#year');
    if(select) select.onchange=()=>{location.hash=`/model/${b}/${m}`+(select.value?'?year='+select.value:'');};
    bindTabs(id=>app.querySelectorAll('[data-zone]').forEach(el=>{el.hidden=id!=='all' && id!==el.dataset.zone;}));
  } else home();
  document.title=content ? app.querySelector('h1').textContent+' — Подбор ламп' : 'Подбор ламп';
  window.scrollTo(0,0);
}
document.querySelector('#search').onsubmit=e=>{
  e.preventDefault();
  const q=input.value.trim();
  if(q) location.hash='/search/'+encodeURIComponent(q);
  else input.focus();
};
window.addEventListener('hashchange',route);
route();
const box=document.createElement('dialog');
box.setAttribute('aria-labelledby','modal-title');
document.body.append(box);
let request;
box.onclose=()=>request?.abort();
window.addEventListener('hashchange',()=>box.close());

function showDetails(title,subtitle) {
  box.innerHTML=`<div class="modal-head"><h2 id="modal-title">${esc(title)}</h2><button aria-label="Закрыть">×</button></div>
    <p class="hint">${esc(subtitle)}</p><div role="status"></div>`;
  box.querySelector('button').onclick=()=>box.close();
  box.showModal();
  box.scrollTop=0;
  return box.querySelector('[role=status]');
}

app.addEventListener('click',async e=>{
  const button=e.target.closest('[data-products],[data-bulb]');
  if (!button) return;
  const {bulb,products}=button.dataset;
  if (bulb) {
    const {base,img}=BULBS[bulb];
    const target=showDetails(bulb,base?'Цоколь '+base:'Сверьте маркировку со старой лампой.');
    if (img) target.innerHTML=`<div class="picture zoom">${bulbImage(bulb)}</div>`;
    else target.textContent='Фото пока нет.';
    return;
  }
  const label=button.closest('article').querySelector('h3').textContent;
  const result=showDetails(label,button.textContent);
  if (!products) {
    result.textContent='Для этой оптики нет списка сменных ламп. Уточните исполнение светового модуля по документации автомобиля.';
    return;
  }
  if (!viaServer) {
    result.textContent=launchHint;
    return;
  }
  result.textContent='Загружаем лампы…';
  request=new AbortController();
  try {
    const response=await fetch('/products'+products,{signal:request.signal});
    if (response.status===404 || (response.ok && !response.headers.get('content-type')?.includes('application/json'))) {
      result.textContent=launchHint;
      return;
    }
    if (!response.ok) throw new Error();
    const items=await response.json();
    if (!items.length) {
      result.textContent='Для этой комплектации пока нет доступных ламп.';
      return;
    }
    result.innerHTML=items.map(({src,title,variant})=>`<article class="size"><div class="thumbnails"><img loading="lazy" src="${esc(src)}" alt=""></div><div>${variant?`<small>${esc(variant)}</small>`:''}${esc(title)}</div></article>`).join('');
  } catch (error) {
    if (error.name!=='AbortError') result.textContent='Не удалось загрузить товары. Проверьте подключение к интернету и убедитесь, что окно сервера открыто. Повторите попытку через минуту.';
  }
});
