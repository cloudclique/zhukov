import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js';
import { doc, onSnapshot, setDoc, arrayUnion, arrayRemove } from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js';
import { app, db, firebaseConfig } from '../firebase-config.js';
import { imageKey, picture, references } from '/poses/references.769fdc89b0f3.js?v=1';

const auth=getAuth(app);
const el=id=>document.getElementById(id);
const tr=text=>window.zhLocale.text(text);
const viewer=el('pose-viewer'), grid=el('study-grid');
const library=el('library'), status=el('pose-status');
const stage=el('pose-stage');
const categoryLabels={
    standing:tr('Standing'), fashion:tr('Fashion'), glamour:tr('Glamour & pin-up'),
    boudoir:tr('Boudoir'), couples:tr('Couples'), everyday:tr('Everyday'),
    chair:tr('Sitting on a chair'), floor:tr('Sitting on the floor'),
    kneel:tr('Kneeling & squatting'), lying:tr('Lying down'), portrait:tr('Upper body'),
    duet:tr('Two people'), sport:tr('Sports & action'), dance:tr('Dance'), cinema:tr('Heroic & cinematic')
};
const database='https://firestore.googleapis.com/v1/projects/'+firebaseConfig.projectId+'/databases/(default)/documents/';

let account,session,stopRole,stopSaves,source,active,angle,ink,swipe;
let poses=[],ideas=[],results=[],saved=new Set();
let category='',sex='both',mode='images',view='diag',onlySaved=false,query='';
const visible=new IntersectionObserver(entries=>{
    for(const entry of entries){
        if(!entry.isIntersecting)continue;
        visible.unobserve(entry.target);
        entry.target.paint();
    }
},{rootMargin:'180px'});
function clearGrid(){
    visible.disconnect();
    grid.replaceChildren();
}
function resetViewer(){
    active=swipe=null;
    delete stage.dataset.file;
    stage.replaceChildren();
    for(const id of ['study-name','study-cue','study-genre','study-number','credit'])el(id).textContent='';
    delete el('save-pose').dataset.save;
}
function setStatus(text){
    library.hidden=true;
    status.hidden=false;status.textContent=text;
}
function deny(updateHeader=true){
    session?.abort();stopSaves?.();stopSaves=null;
    viewer.close();clearGrid();
    resetViewer();
    saved.clear();
    source=account=null;
    poses=[];ideas=[];results=[];
    el('pose-search').value=query='';
    category='';onlySaved=false;
    el('pose-index').replaceChildren();el('pose-category').replaceChildren();
    for(const id of ['saved-count','pose-title','result-count'])el(id).textContent='';
    sex='both';mode='images';view='diag';syncControls();
    setStatus(tr('Administrator access required.'));
    if(updateHeader)window.updateHeaderAuthState?.(auth.currentUser,false);
}

function report(){
    const error=el('pose-error');
    error.hidden=false;error.textContent=tr('Could not save your favorite. Please try again.');
    if(viewer.open)viewer.close();
    setTimeout(()=>error.hidden=true,4500);
}
function favoriteRef(){
    return doc(db,'adminPoseFavorites',account.uid);
}
function toggle(id){
    if(!account||auth.currentUser!==account)return;
    const signal=session.signal;
    setDoc(favoriteRef(),{poses:(saved.has(id)?arrayRemove:arrayUnion)(id)},{merge:true})
        .catch(()=>{if(!signal.aborted)report();});
}
function decorate(button,id){
    const on=saved.has(id);
    button.dataset.save=id;
    button.setAttribute('aria-pressed',String(on));
    button.setAttribute('aria-label',on?tr('Remove from favorites'):tr('Add to favorites'));
    if(!button.firstChild)button.append(el('pose-heart').content.cloneNode(true));
}
function syncSaved(){
    el('saved-count').textContent=saved.size;
    if(active)decorate(el('save-pose'),active.id);
    if(onlySaved&&!viewer.open)filter(grid.childElementCount);
    else for(const button of grid.querySelectorAll('[data-save]'))decorate(button,button.dataset.save);
}


// Keep saved directions addressable by their original IDs. No geometry is read.
function directionCards(catalog){
    const cards=[];
    for(const [index,group] of catalog.categories.entries()){
        for(const [i,row] of group.rows.entries()){
            const cue=[catalog.gestures[row[1]][2]];
            if(row[10])cue.push(catalog.gestures[row[10]][2]);
            cards.push({id:group.id+'-'+i,title:row[0],group:group.id,idea:true,
                hint:cue.join(' / '),rank:i*100+index});
        }
    }
    return cards.sort((a,b)=>a.rank-b.rank);
}
function prepare(item){
    item.label=categoryLabels[item.group];
    item.text=[item.title,item.label,item.hint,item.sheet?'Mint':item.idea?'':'Shisei'].join(' ').toLowerCase();
    return item;
}

async function start(user){
    account=user;
    window.updateHeaderAuthState?.(user,true,true);
    const {signal}=session=new AbortController();
    source=references(database,user,signal);
    setStatus(tr('Loading poses…'));
    try {
        const [rows,catalog]=await Promise.all([source.index(),source.directions()]);
        if(signal.aborted||account!==user)return;
        // Interleave categories so the first screen includes different subjects.
        const order=['standing','chair','fashion','duet','dance','portrait','couples','everyday',
            'floor','kneel','lying','sport','cinema','glamour','boudoir'];
        const counts=new Map();
        poses=rows.map(item=>{
            const n=counts.get(item.group)||0;
            counts.set(item.group,n+1);
            item.rank=n*order.length+order.indexOf(item.group);
            return prepare(item);
        }).sort((a,b)=>a.rank-b.rank);
        ideas=directionCards(catalog).map(prepare);
        for(const [id,title] of Object.entries({'':tr('All poses'),...categoryLabels})){
            const button=document.createElement('button');
            button.append(title,document.createElement('span'));
            button.dataset.category=id;
            button.onclick=()=>choose(id);
            el('pose-index').append(button);
            const option=new Option(title,id);
            option.id='category-'+(id||'all');
            el('pose-category').add(option);
        }
        stopSaves=onSnapshot(favoriteRef(),snap=>{
            if(signal.aborted)return;
            saved=new Set(snap.data()?.poses||[]);
            syncSaved();
        },()=>{if(!signal.aborted)deny();});
        status.hidden=true;library.hidden=false;choose('');
    } catch {
        if(signal.aborted)return;
        deny();setStatus(tr('The library could not load. Please reload the page.'));
    }
}
onAuthStateChanged(auth,user=>{
    stopRole?.();deny(!user||user.isAnonymous);
    if(!user||user.isAnonymous)return;
    setStatus(tr('Checking access…'));
    stopRole=onSnapshot(doc(db,'users',user.uid),{includeMetadataChanges:true},snap=>{
        if(auth.currentUser!==user)return;
        if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
        if(snap.data()?.role!=='admin')deny();
        else if(user!==account)start(user);
    },deny);
});
document.addEventListener('click',e=>{
    if(e.target.closest('#login-btn-header'))signInWithPopup(auth,new GoogleAuthProvider()).catch(()=>{});
    if(e.target.closest('#logout-btn'))signOut(auth);
});
window.addEventListener('pagehide',()=>{stopRole?.();deny(false);});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});

function choose(id){
    category=id;el('pose-category').value=id;
    for(const b of el('pose-index').children)b.setAttribute('aria-pressed',String(b.dataset.category===id));
    filter();
}

function filter(keep=0){
    if(!source||!poses.length)return;
    const words=query.toLowerCase().trim().split(/\s+/);
    const showSavedIdeas=onlySaved && mode==='images' && sex==='both' && view==='diag';
    const items=mode==='ideas'?ideas:showSavedIdeas?poses.concat(ideas):poses;
    const matches=items.filter(p=>{
        if(onlySaved&&!saved.has(p.id))return false;
        if(!p.idea){
            if(sex!=='both'&&p.sex!=='pair'&&p.sex!==sex)return false;
            if(!imageKey(p,view,mode==='line'))return false;
        }
        return words.every(w=>p.text.includes(w));
    });
    if(sex!=='both'&&mode!=='ideas')matches.sort((a,b)=>Number(b.sex===sex)-Number(a.sex===sex));
    const counts={'':matches.length};
    for(const p of matches)counts[p.group]=(counts[p.group]||0)+1;
    for(const button of el('pose-index').children){
        const id=button.dataset.category;
        button.lastChild.textContent=counts[id]||0;
        const option=el('pose-category').options.namedItem('category-'+(id||'all'));
        option.textContent=button.firstChild.textContent+' ('+(counts[id]||0)+')';
    }
    results=category?matches.filter(p=>p.group===category):matches;
    el('pose-title').textContent=category?categoryLabels[category]:onlySaved?tr('Favorites'):mode==='ideas'?tr('Directions'):tr('All poses');
    el('result-count').textContent=results.length+' / '+(onlySaved?saved.size:items.length);
    el('no-poses').hidden=!!results.length;
    clearGrid();
    more(Math.max(30,keep));
}
async function paint(target,item,angle,ink,priority=false){
    if(!source||!target.isConnected)return;
    const key=imageKey(item,angle,ink);
    const signal=session.signal;
    target.dataset.file=key;
    const needed=()=>!signal.aborted && target.isConnected && target.dataset.file===key;
    if(!priority)target.replaceChildren();
    target.setAttribute('aria-busy','true');
    try{
        const src=await source.image(key,needed,priority);
        if(src&&needed())target.replaceChildren(picture(item,angle,src));
    } catch {
        if(needed())target.textContent=tr('The library could not load. Please reload the page.');
    } finally {
        if(needed())target.removeAttribute('aria-busy');
    }
}
function more(count=30){
    const offset=grid.childElementCount;
    const fragment=document.createDocumentFragment();
    for(const item of results.slice(offset,offset+count)){
        const card=document.createElement('article');
        card.className='study';
        const open=document.createElement('button');
        open.className='study-open';
        open.innerHTML='<span class="study-paper"></span><strong translate="no"></strong><small></small>';
        open.querySelector('strong').textContent=item.title;
        const paper=open.firstChild;
        const detail=open.querySelector('small');
        detail.textContent=item.label;
        if(item.idea){
            paper.classList.add('direction');
            paper.translate=false;
            paper.textContent=item.hint;
            detail.textContent+=' · '+tr('Directions');
        }else{
            const selected=view,lines=mode==='line';
            paper.paint=()=>paint(paper,item,selected,lines);
            visible.observe(paper);
            const n=item.sheet?10:Object.keys(item.views).length;
            detail.textContent+=' · '+n+' '+tr('angles');
        }
        open.onclick=()=>show(item);
        const heart=document.createElement('button');
        heart.className='heart';decorate(heart,item.id);
        heart.onclick=()=>toggle(item.id);
        card.append(open,heart);fragment.append(card);
    }
    grid.append(fragment);
    el('more-studies').hidden=grid.childElementCount>=results.length;
}
el('more-studies').onclick=()=>more();
el('pose-search').oninput=e=>{query=e.currentTarget.value;filter();};
el('pose-category').onchange=e=>choose(e.currentTarget.value);
function syncControls(){
    for(const [id,key,value] of [['figures','sex',sex],['mode','mode',mode],['orientation','view',view]]){
        for(const b of el(id).children)b.setAttribute('aria-pressed',String(b.dataset[key]===value));
    }
    el('figures').hidden=el('orientation').hidden=mode==='ideas';
    el('saved-only').setAttribute('aria-pressed',String(onlySaved));
}
el('saved-only').onclick=()=>{
    onlySaved=!onlySaved;
    if(onlySaved){
        mode='images';view='diag';sex='both';
        el('pose-search').value=query='';
    }
    syncControls();choose('');
};
for(const button of el('figures').children)button.onclick=()=>{
    sex=button.dataset.sex;syncControls();filter();
};
for(const button of el('orientation').children)button.onclick=()=>{
    view=button.dataset.view;syncControls();filter();
};
for(const button of el('mode').children)button.onclick=()=>{
    mode=button.dataset.mode;syncControls();filter();
};

function show(item){
    active=item;
    el('study-name').textContent=item.title;
    el('study-genre').textContent=item.label;
    el('study-cue').textContent=item.hint;
    el('credit').textContent=item.idea?'':(item.sheet?'Mint':'Shisei')+' · CC0';
    el('study-number').textContent=(results.indexOf(item)+1)+' / '+results.length;
    decorate(el('save-pose'),item.id);
    for(const id of ['previous-pose','next-pose'])el(id).disabled=results.length<2;
    if(!viewer.open)viewer.showModal();
    viewer.scrollTop=0;
    stage.hidden=viewer.querySelector('.camera-controls').hidden=!!item.idea;
    if(item.idea){
        delete stage.dataset.file;
        stage.replaceChildren();
    }else{
        ink=mode==='line';
        camera(view);
    }
}
function camera(next){
    if(!active||active.idea)return;
    angle=next;
    const files=active.views?.[angle];
    const isLine=!!files && (ink||!files.clay) && !!files.line;
    for(const b of viewer.querySelectorAll('[data-angle]')){
        b.hidden=!imageKey(active,b.dataset.angle,false);
        b.setAttribute('aria-pressed',String(b.dataset.angle===angle));
    }
    el('ink-toggle').hidden=!(files?.line&&files?.clay);
    el('ink-toggle').textContent=isLine?'3D':tr('Line art');
    paint(stage,active,angle,isLine,true);
}
for(const btn of viewer.querySelectorAll('[data-angle]'))btn.onclick=()=>camera(btn.dataset.angle);
el('ink-toggle').onclick=()=>{ink=!ink;camera(angle);};
function turn(step){
    const controls=[...viewer.querySelectorAll('[data-angle]:not([hidden])')];
    const i=controls.findIndex(b=>b.dataset.angle===angle);
    if(i>=0)camera(controls[(i+step+controls.length)%controls.length].dataset.angle);
}
stage.onpointerdown=e=>{
    if(!e.isPrimary)return;
    swipe={x:e.clientX,y:e.clientY};
    stage.setPointerCapture(e.pointerId);
};
stage.onpointerup=e=>{
    if(!swipe||!e.isPrimary)return;
    const dx=e.clientX-swipe.x;
    if(Math.abs(dx)>Math.max(32,Math.abs(e.clientY-swipe.y)))turn(dx<0?1:-1);
    swipe=null;
};
stage.onpointercancel=()=>{swipe=null;};
el('save-pose').onclick=()=>toggle(active.id);
function move(step){
    if(active)show(results[(results.indexOf(active)+step+results.length)%results.length]);
}
el('previous-pose').onclick=()=>move(-1);
el('next-pose').onclick=()=>move(1);
el('close-pose').onclick=()=>viewer.close();
viewer.onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();move(e.key==='ArrowRight'?1:-1);
    }
};
viewer.onclose=()=>{
    if(viewer.open)return;
    resetViewer();
    if(onlySaved)filter(grid.childElementCount);
};
