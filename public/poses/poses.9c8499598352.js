import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js';
import { doc, onSnapshot, setDoc, arrayUnion, arrayRemove } from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js';
import { app, db, firebaseConfig } from '../firebase-config.js';
import { figure, render, unpack } from '/poses/rig.38a5aefef7d1.js?v=1';

const auth=getAuth(app);
const el=id=>document.getElementById(id);
const tr=text=>window.zhLocale.text(text);
const viewer=el('pose-viewer'), grid=el('study-grid');
const library=el('library'), status=el('pose-status');
const large=el('large-pose');
const categoryLabels={
    standing:tr('Standing'), fashion:tr('Fashion'), glamour:tr('Glamour & pin-up'),
    boudoir:tr('Boudoir'), couples:tr('Couples'), everyday:tr('Everyday'),
    chair:tr('Sitting on a chair'), floor:tr('Sitting on the floor'),
    kneel:tr('Kneeling & squatting'), lying:tr('Lying down'), portrait:tr('Upper body'),
    duet:tr('Two people'), sport:tr('Sports & action'), dance:tr('Dance'), cinema:tr('Heroic & cinematic')
};
const database='https://firestore.googleapis.com/v1/projects/'+firebaseConfig.projectId+'/databases/(default)/documents/';
const baseTilt=row=>['front','back','side'].includes(row[9])?38:9;
let account,session,stopRole,stopSaves,model,hires,loading,poses=[],results=[],saved=new Set();
let category='',sex='both',ink=false,onlySaved=false,query='',active,parts,yaw,tilt,drag,frame,settle,renderTick;
let cards=new Map(),paintQueue=new Set();
const canvasObserver=new IntersectionObserver(entries=>{
    for(const entry of entries){
        const c=entry.target;
        if(!entry.isIntersecting)paintQueue.delete(c);
        else if(cards.has(c))paintQueue.add(c);
    }
    schedule();
},{rootMargin:'240px'});

function schedule(){
    if(!paintQueue.size||renderTick)return;
    renderTick=requestAnimationFrame(()=>{
        renderTick=0;
        const end=performance.now()+7;
        while(paintQueue.size&&performance.now()<end){
            const canvas=paintQueue.values().next().value;
            paintQueue.delete(canvas);
            if(!cards.has(canvas))continue;
            const item=cards.get(canvas);
            const w=Math.min(490,Math.round(canvas.clientWidth*Math.min(devicePixelRatio,1.8))||320);
            render(canvas,figure(model,item.row,variant(item)),item.row[8],baseTilt(item.row),ink,w,Math.max(120,Math.round(w*(canvas.clientHeight-21)/(canvas.clientWidth||1))));
            canvasObserver.unobserve(canvas);
            cards.delete(canvas);
        }
        schedule();
    });
}
function clearGrid(){
    canvasObserver.disconnect();
    paintQueue.clear();cards.clear();
    grid.replaceChildren();
}
function variant(item){
    return sex==='both'&&!item.row[10]?(item.male?'male':'female'):sex;
}
function setStatus(text){
    library.hidden=true;
    status.hidden=false;status.textContent=text;
}
function deny(updateHeader=true){
    session?.abort();stopSaves?.();stopSaves=null;
    viewer.close();clearGrid();
    large.width=0;
    saved.clear();
    active=model=hires=loading=parts=drag=account=null;
    poses=[];results=[];
    el('pose-search').value=query='';
    category='';onlySaved=false;
    el('pose-index').replaceChildren();el('pose-category').replaceChildren();
    for(const id of ['study-name','study-cue','study-genre','saved-count','study-number'])el(id).textContent='';
    el('saved-only').setAttribute('aria-pressed','false');
    setStatus(tr('Administrator access required.'));
    if(updateHeader)window.updateHeaderAuthState?.(auth.currentUser,false);
}

// Keep the private mesh out of the service worker and persistent Firestore caches.
async function asset(name,signal){
    const user=account;
    const token=await user.getIdToken();
    const res=await fetch(database+'adminPoseLibrary/'+name+'-v1',{
        signal,cache:'no-store',redirect:'error',headers:{Authorization:'Bearer '+token}
    });
    if(!res.ok||user!==auth.currentUser)throw Error('Pose library unavailable');
    const data=(await res.json()).fields.data;
    if(signal.aborted)throw Error('Cancelled');
    return name==='catalog'?JSON.parse(data.stringValue):unpack(Uint8Array.from(atob(data.bytesValue),v=>v.charCodeAt(0)));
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
    if(onlySaved&&!viewer.open)filter();
    else for(const button of grid.querySelectorAll('[data-save]'))decorate(button,button.dataset.save);
}

async function start(user){
    account=user;
    window.updateHeaderAuthState?.(user,true,true);
    const {signal}=session=new AbortController();
    setStatus(tr('Loading poses…'));
    try {
        const [catalog,mesh]=await Promise.all([asset('catalog',signal),asset('model',signal)]);
        if(signal.aborted||account!==user)return;
        model={...catalog,mesh};
        const categories=[{id:'',title:tr('All poses'),count:0}];
        let index=0;
        for(const group of catalog.categories){
            const label=categoryLabels[group.id]||group.title;
            categories.push({id:group.id,title:label,count:group.rows.length});
            for(const [i,row] of group.rows.entries()){
                const cue=[catalog.gestures[row[1]][2]];
                if(row[10])cue.push(catalog.gestures[row[10]][2]);
                const hint=cue.join(' / ');
                poses.push({id:group.id+'-'+i,group:group.id,label,row,hint,male:!!((i+index)%2),rank:i*100+index,
                    text:[row[0],label,group.title,hint].join(' ').toLowerCase()});
            }
            index++;
        }
        categories[0].count=poses.length;
        poses.sort((a,b)=>a.rank-b.rank);
        for(const {id,title,count} of categories){
            const button=document.createElement('button'),number=document.createElement('span');
            number.textContent=count;
            button.append(title,number);button.dataset.category=id;
            button.onclick=()=>choose(id);
            el('pose-index').append(button);
            el('pose-category').add(new Option(title+' ('+count+')',id));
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
function filter(){
    if(!model)return;
    const words=query.toLowerCase().trim().split(/\s+/);
    results=poses.filter(p=>(!category||p.group===category)&&(!onlySaved||saved.has(p.id))&&words.every(w=>p.text.includes(w)));
    el('pose-title').textContent=category?categoryLabels[category]:onlySaved?tr('Favorites'):tr('All poses');
    el('result-count').textContent=results.length+' / '+poses.length;
    el('no-poses').hidden=!!results.length;
    clearGrid();
    more();
}
function more(){
    const offset=grid.childElementCount;
    const fragment=document.createDocumentFragment();
    for(const item of results.slice(offset,offset+30)){
        const card=document.createElement('article');
        card.className='study';
        const open=document.createElement('button');
        open.className='study-open';
        open.innerHTML='<span class="study-paper"><canvas></canvas></span><strong translate="no"></strong><small translate="no"></small>';
        open.querySelector('strong').textContent=item.row[0];
        open.querySelector('small').textContent=item.hint;
        const canvas=open.querySelector('canvas');
        canvas.parentElement.classList.toggle('line',ink);
        canvas.parentElement.classList.toggle('cool',variant(item)==='male');
        cards.set(canvas,item);canvasObserver.observe(canvas);
        open.onclick=()=>show(item);
        const heart=document.createElement('button');
        heart.className='heart';decorate(heart,item.id);
        heart.onclick=()=>toggle(item.id);
        card.append(open,heart);fragment.append(card);
    }
    grid.append(fragment);
    el('more-studies').hidden=grid.childElementCount>=results.length;
}
el('more-studies').onclick=more;
el('pose-search').oninput=e=>{query=e.currentTarget.value;filter();};
el('pose-category').onchange=e=>choose(e.currentTarget.value);
el('saved-only').onclick=e=>{
    onlySaved=!onlySaved;
    e.currentTarget.setAttribute('aria-pressed',String(onlySaved));
    filter();
};
function setSwitch(id,btn){
    for(const b of el(id).children)b.setAttribute('aria-pressed',String(b===btn));
}
for(const button of el('figures').children)button.onclick=()=>{
    sex=button.dataset.sex;setSwitch('figures',button);filter();
};
for(const button of el('finish').children)button.onclick=()=>{
    ink=button.dataset.ink==='true';setSwitch('finish',button);filter();
};

function show(item){
    active=item;
    el('study-name').textContent=item.row[0];
    el('study-genre').textContent=item.label;
    el('study-cue').textContent=item.hint;
    el('study-number').textContent=(results.indexOf(item)+1)+' / '+results.length;
    decorate(el('save-pose'),item.id);
    for(const id of ['previous-pose','next-pose'])el(id).disabled=results.length<2;
    if(!viewer.open)viewer.showModal();
    parts=figure(model,item.row,variant(item),hires||model.mesh);
    camera('reset');
    if(!hires&&!loading){
        const {signal}=session;
        loading=asset('detail',signal).then(mesh=>{
            if(signal.aborted)return;
            hires=mesh;
            if(!active)return;
            parts=figure(model,active.row,variant(active),mesh);
            draw();
        }).catch(()=>{if(!signal.aborted)loading=null;});
    }
}
function draw(){
    if(!viewer.open||!parts)return;
    const rect=el('pose-stage').getBoundingClientRect();
    const scale=Math.min(devicePixelRatio,(drag?480:1200)/Math.max(rect.width,rect.height));
    render(large,parts,yaw,tilt,ink,Math.round(rect.width*scale),Math.round(rect.height*scale));
    el('ink-toggle').setAttribute('aria-pressed',String(ink));
    el('ink-toggle').textContent=ink?'3D':tr('Line art');
}
function camera(view){
    yaw=view==='reset'?active.row[8]:({front:0,side:90,back:180})[view];
    tilt=view==='reset'?baseTilt(active.row):0;
    for(const b of viewer.querySelectorAll('[data-angle]'))b.setAttribute('aria-pressed',String(b.dataset.angle===view));
    draw();
}
for(const btn of viewer.querySelectorAll('[data-angle]'))btn.onclick=()=>camera(btn.dataset.angle);
el('ink-toggle').onclick=()=>{
    ink=!ink;
    setSwitch('finish',el('finish').children[Number(ink)]);
    draw();
};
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
    active=parts=drag=null;
    large.width=0;
    if(!model)return;
    if(onlySaved)filter();
    else if(grid.querySelector('.study-paper')?.classList.contains('line')!==ink){
        const size=grid.childElementCount;
        filter();while(grid.childElementCount<size&&grid.childElementCount<results.length)more();
    }
};
large.onpointerdown=e=>{
    if(drag||!e.isPrimary)return;
    drag={x:e.clientX,y:e.clientY,yaw,tilt,id:e.pointerId};
    large.setPointerCapture(e.pointerId);
};
large.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    yaw=drag.yaw-(e.clientX-drag.x)*.65;
    tilt=Math.max(-85,Math.min(85,drag.tilt+(e.clientY-drag.y)*.45));
    for(const b of viewer.querySelectorAll('[data-angle]'))b.setAttribute('aria-pressed','false');
    cancelAnimationFrame(frame);frame=requestAnimationFrame(draw);
};
large.onlostpointercapture=()=>{drag=null;draw();};
window.addEventListener('resize',()=>{clearTimeout(settle);settle=setTimeout(draw,120);});
