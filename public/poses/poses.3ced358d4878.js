import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js';
import { doc, onSnapshot, setDoc, arrayUnion, arrayRemove } from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js';
import { app, db, firebaseConfig } from '../firebase-config.js';
import { picture, references } from '/poses/references.8ae173b72d09.js?v=3';
import { boardChoices, placePose } from '/moodboard/pose-frames.65b05dbdd1ec.js?v=2';
import { boardPose } from '/moodboard/image-size.fecb9510172b.js?v=1';
import { invalidateCache } from '../site-cache.js';

const auth=getAuth(app);
const el=id=>document.getElementById(id);
const boardLibrary=el('board-pose-library');
let destination=null;
const tr=text=>window.zhLocale.text(text);
const viewer=el('pose-viewer'), grid=el('study-grid');
const library=el('library'), status=el('pose-status');
const stage=el('pose-stage');
const picker=el('board-picker'),target=el('target-board'),createTitle=el('create-title');
const addPose=el('add-pose'),confirmPlace=el('confirm-place'),openTarget=el('open-target');
let selection=null;
const guide=el('pose-guide'),multi=el('multiple-angles'),slider=el('pose-angle');
let angle=0,displayed=0,drag=null;
const categoryLabels={
    standing:tr('Standing'), fashion:tr('Fashion'), glamour:tr('Glamour & pin-up'),
    boudoir:tr('Boudoir'), couples:tr('Couples'), everyday:tr('Everyday'),
    chair:tr('Sitting on a chair'), stool:tr('Sitting on a stool'), floor:tr('Sitting on the floor'),
    kneel:tr('Kneeling & squatting'), lying:tr('Lying down'), portrait:tr('Upper body'),
    duet:tr('Two people'), sport:tr('Sports & action'), dance:tr('Dance'), cinema:tr('Heroic & cinematic')
};
const database='https://firestore.googleapis.com/v1/projects/'+firebaseConfig.projectId+'/databases/(default)/documents/';

let account,session,stopRole,stopSaves,source,active;
let poses=[],ideas=[],results=[],saved=new Set();
let category='',sex='both',mode='images',onlySaved=false,query='';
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
    active=null;
    resetAngles();
    delete stage.dataset.file;
    stage.replaceChildren();
    for(const id of ['study-name','study-cue','study-genre','study-number'])el(id).textContent='';
    delete el('save-pose').dataset.save;
}
function setStatus(text){
    library.hidden=true;
    status.hidden=false;status.textContent=text;
}
function deny(updateHeader=true){
    session?.abort();stopSaves?.();stopSaves=null;
    clearPicker();
    viewer.close();clearGrid();
    resetViewer();
    saved.clear();
    source=account=null;
    poses=[];ideas=[];results=[];
    el('pose-search').value=query='';
    guide.replaceChildren();multi.setAttribute('aria-pressed','false');
    category='';onlySaved=false;
    el('pose-index').replaceChildren();el('pose-category').replaceChildren();
    for(const id of ['saved-count','pose-title','result-count'])el(id).textContent='';
    sex='both';mode='images';syncControls();
    setStatus(tr('Administrator access required.'));
    if(updateHeader&&!boardLibrary)window.updateHeaderAuthState?.(auth.currentUser,false);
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
    if(item.photo){
        item.title=item.label+' \u00b7 '+String(item.number).padStart(3,'0');
        item.guideTitle=tr('Guide')+' '+item.guide;
        // The cover is the first angle. The remaining originals travel in small batches.
        item.views=item.angles?.flatMap(([key,count])=>Array.from({length:count},(_,offset)=>({key,offset})));
    }
    item.text=[item.title,item.label,item.group,item.hint,item.keywords,item.guideTitle,item.page].join(' ').toLowerCase();
    return item;
}

async function start(user){
    account=user;
    if(!boardLibrary)window.updateHeaderAuthState?.(user,true,true);
    const {signal}=session=new AbortController();
    source=references(database,user,signal);
    setStatus(tr('Loading poses…'));
    try {
        const [index,catalog]=await Promise.all([source.index(),boardLibrary?null:source.directions()]);
        if(signal.aborted||account!==user)return;
        poses=index.map(prepare);
        guide.replaceChildren(new Option(tr('All guides'),''));
        for(const n of [...new Set(poses.map(p=>p.guide))].sort((a,b)=>a-b)){
            guide.add(new Option(tr('Guide')+' '+n,n));
        }
        ideas=catalog?directionCards(catalog).map(prepare):[];
        syncControls();
        // Leave prior saves intact in Firestore without reviving retired photos or counts.
        const available=new Set([...poses,...ideas].map(item=>item.id));
        stopSaves=onSnapshot(favoriteRef(),snap=>{
            if(signal.aborted)return;
            saved=new Set((snap.data()?.poses||[]).filter(id=>available.has(id)));
            syncSaved();
        },()=>{if(!signal.aborted)deny();});
        status.hidden=true;library.hidden=false;choose('');
    } catch {
        if(signal.aborted)return;
        deny();setStatus(tr('The library could not load. Please reload the page.'));
    }
}
function watchRole(user){
    stopRole?.();deny(!user||user.isAnonymous);
    if(!user||user.isAnonymous)return;
    setStatus(tr('Checking access…'));
    stopRole=onSnapshot(doc(db,'users',user.uid),{includeMetadataChanges:true},snap=>{
        if(auth.currentUser!==user||(boardLibrary&&!destination))return;
        if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
        if(snap.data()?.role!=='admin')deny();
        else if(user!==account)start(user);
    },deny);
}
if(!boardLibrary){
    onAuthStateChanged(auth,watchRole);
    document.addEventListener('click',e=>{
        if(e.target.closest('#login-btn-header'))signInWithPopup(auth,new GoogleAuthProvider()).catch(()=>{});
        if(e.target.closest('#logout-btn'))signOut(auth);
    });
    window.addEventListener('pagehide',()=>{stopRole?.();deny(false);});
    window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
}

// The board hosts the same library, with one fixed destination and no text-only ideas.
export function browseForBoard(context){
    if(!boardLibrary?.open||auth.currentUser!==context.user)return;
    destination=context;
    el('mode').hidden=true;
    watchRole(context.user);
    return ()=>{
        destination=null;
        stopRole?.();stopRole=null;
        deny(false);
    };
}

function currentItems(){
    if(mode==='ideas')return ideas;
    const anglesOnly=multi.getAttribute('aria-pressed')==='true';
    const filtered=poses.filter(p=>(!guide.value||p.guide===Number(guide.value))&&(!anglesOnly||p.views));
    return onlySaved&&sex==='both'&&!guide.value&&!anglesOnly?filtered.concat(ideas):filtered;
}

function updateCategories(){
    const groups=new Set(currentItems().map(item=>item.group));
    if(!groups.has(category))category='';
    const menu=el('pose-category'),index=el('pose-index');
    index.replaceChildren();menu.replaceChildren();
    for(const id of ['',...groups]){
        const title=id?categoryLabels[id]:tr('All poses');
        const button=document.createElement('button');
        button.append(title,document.createElement('span'));
        button.dataset.category=id;
        button.onclick=()=>choose(id);
        index.append(button);
        const option=new Option(title,id);
        option.id='category-'+(id||'all');
        menu.add(option);
    }
}

function choose(id){
    category=id;el('pose-category').value=id;
    for(const b of el('pose-index').children)b.setAttribute('aria-pressed',String(b.dataset.category===id));
    filter();
}

function filter(keep=0){
    if(!source||!poses.length)return;
    const words=query.toLowerCase().trim().split(/\s+/);
    const items=currentItems();
    const matches=items.filter(p=>{
        if(onlySaved&&!saved.has(p.id))return false;
        if(!p.idea&&sex!=='both'&&p.sex!=='pair'&&p.sex!==sex)return false;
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
async function paint(target,item,detail=false,position=0,keep=false){
    if(!source||!target.isConnected)return;
    const key=position?item.photo+'/'+position:detail?item.photo:item.thumb;
    const signal=session.signal;
    target.dataset.file=key;
    if(!keep)target.replaceChildren();
    // Display the preview immediately while fetching a larger version of the same photo.
    if(detail&&!keep&&item.thumb){
        const preview=grid.querySelector('[data-file="'+item.thumb+'"] .pose-frame');
        if(preview)target.append(preview.cloneNode(true));
    }
    const needed=()=>!signal.aborted && target.isConnected && target.dataset.file===key &&
        (!detail || (viewer.open && active===item));
    target.setAttribute('aria-busy','true');
    if(detail)addPose.disabled=true;
    try{
        const src=await source.image(item,needed,detail,position);
        if(!src||!needed())return;
        const frame=picture(item,src);
        if(detail)await frame.firstChild.decode();
        if(!needed())return;
        target.replaceChildren(frame);
        if(detail)addPose.disabled=false;
        if(detail&&item.views){
            displayed=position;
            el('angle-error').hidden=true;
            // Warm the next batch without fetching any other pose's angles.
            const current=item.views[position-1]?.key;
            const adjacent=new Set();
            for(const step of [1,2,3,-1,-2,-3]){
                const next=position+step;
                const batch=item.views[next-1]?.key;
                if(batch&&batch!==current&&!adjacent.has(batch)){
                    adjacent.add(batch);
                    source.image(item,()=>viewer.open&&active===item,true,next,true).catch(()=>{});
                }
            }
        }
    } catch {
        if(!needed())return;
        if(!target.firstChild)target.textContent=tr('The library could not load. Please reload the page.');
        else if(detail&&item.views){
            setPosition(displayed);
            el('angle-error').textContent=tr('The library could not load. Please reload the page.');
            el('angle-error').hidden=false;
        }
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
            detail.textContent=item.guideTitle;
            if(item.views){
                const badge=document.createElement('span');
                badge.className='angle-badge';
                badge.title=tr('Multiple angles');
                badge.append(multi.querySelector('svg').cloneNode(true),String(item.views.length+1));
                const visual=document.createElement('span');
                visual.className='study-visual';
                paper.replaceWith(visual);
                visual.append(paper,badge);
            }
            paper.paint=()=>paint(paper,item);
            visible.observe(paper);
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
    for(const [id,key,value] of [['figures','sex',sex],['mode','mode',mode]]){
        for(const b of el(id).children)b.setAttribute('aria-pressed',String(b.dataset[key]===value));
    }
    el('figures').hidden=mode==='ideas'||new Set(poses.map(item=>item.sex)).size<2;
    el('guide-tools').hidden=mode==='ideas';
    multi.hidden=!!guide.value&&!poses.some(p=>p.guide===Number(guide.value)&&p.views);
    if(multi.hidden)multi.setAttribute('aria-pressed','false');
    el('saved-only').setAttribute('aria-pressed',String(onlySaved));
    if(poses.length)updateCategories();
}
el('saved-only').onclick=()=>{
    onlySaved=!onlySaved;
    if(onlySaved){
        mode='images';sex='both';
        guide.value='';multi.setAttribute('aria-pressed','false');
        el('pose-search').value=query='';
    }
    syncControls();choose('');
};
guide.onchange=()=>{syncControls();choose('');};
multi.onclick=()=>{
    multi.setAttribute('aria-pressed',String(multi.getAttribute('aria-pressed')!=='true'));
    syncControls();choose('');
};
for(const button of el('figures').children)button.onclick=()=>{
    sex=button.dataset.sex;syncControls();choose(category);
};
for(const button of el('mode').children)button.onclick=()=>{
    mode=button.dataset.mode;syncControls();choose(category);
};

function setPosition(n){
    angle=n;
    slider.value=String(n+1);
    el('angle-count').textContent=(n+1)+' / '+slider.max;
}
function resetAngles(){
    drag=null;
    angle=displayed=0;
    stage.classList.remove('has-angles');
    el('angle-controls').hidden=true;
    el('angle-count').textContent='';
    el('angle-error').hidden=true;
    slider.max=slider.value='1';
}
function selectAngle(n){
    if(!viewer.open||!active?.views)return;
    const count=active.views.length+1;
    n=((n%count)+count)%count;
    if(n===angle)return;
    setPosition(n);
    paint(stage,active,true,n,true);
}
slider.oninput=()=>selectAngle(slider.valueAsNumber-1);
el('angle-prev').onclick=()=>selectAngle(angle-1);
el('angle-next').onclick=()=>selectAngle(angle+1);
stage.onpointerdown=e=>{
    if(!active?.views||!e.isPrimary||e.button!==0)return;
    stage.setPointerCapture(e.pointerId);
    const step=Math.max(9,Math.min(42,stage.clientWidth/(active.views.length+1)));
    drag={id:e.pointerId,x:e.clientX,angle,step};
};
stage.onpointermove=e=>{
    if(drag?.id===e.pointerId)selectAngle(drag.angle+Math.round((e.clientX-drag.x)/drag.step));
};
stage.onlostpointercapture=()=>{drag=null;};

function show(item){
    active=item;
    resetAngles();
    if(item.views){
        slider.max=String(item.views.length+1);
        setPosition(0);
        el('angle-controls').hidden=false;
        stage.classList.add('has-angles');
    }
    el('study-name').textContent=item.title;
    el('study-genre').textContent=item.guideTitle||item.label;
    el('study-cue').textContent=item.hint||'';
    el('study-number').textContent=(results.indexOf(item)+1)+' / '+results.length;
    decorate(el('save-pose'),item.id);
    for(const id of ['previous-pose','next-pose'])el(id).disabled=results.length<2;
    if(!viewer.open)viewer.showModal();
    viewer.scrollTop=0;
    stage.hidden=!!item.idea;
    addPose.hidden=!!item.idea;
    if(item.idea){
        delete stage.dataset.file;
        stage.replaceChildren();
    }else{
        paint(stage,item,true);
    }
}
el('save-pose').onclick=()=>toggle(active.id);
function move(step){
    if(active)show(results[(results.indexOf(active)+step+results.length)%results.length]);
}
el('previous-pose').onclick=()=>move(-1);
el('next-pose').onclick=()=>move(1);
el('close-pose').onclick=()=>viewer.close();
viewer.onclick=e=>{if(e.target===viewer)viewer.close();};
viewer.onkeydown=e=>{
    if(e.target===slider)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();move(e.key==='ArrowRight'?1:-1);
    }
};
viewer.onclose=()=>{
    if(viewer.open)return;
    clearPicker();
    resetViewer();
    if(onlySaved)filter(grid.childElementCount);
};

function clearPicker(){
    picker.close();
    selection=null;
    target.replaceChildren();
    createTitle.value='';
    picker.querySelector('img').removeAttribute('src');
    picker.querySelector('.picked-pose span').textContent='';
    el('place-status').textContent=el('sharing-hint').textContent='';
    openTarget.removeAttribute('href');
}
function sharing(){
    const board=selection?.choices?.find(b=>b.id===target.value);
    createTitle.required=target.value==='new:';
    createTitle.hidden=!createTitle.required;
    el('sharing-hint').textContent=board?.shared?tr('Anyone with the board link can see this angle.'):
        board?tr('Only people with access to this board can see this angle.'):
        createTitle.required?tr('This new moodboard will be private.'):'';
    confirmPlace.disabled=!target.value;
}
target.onchange=sharing;
el('cancel-place').onclick=clearPicker;
picker.oncancel=e=>{e.preventDefault();clearPicker();};
picker.onclick=e=>{
    if(e.target!==picker)return;
    const r=picker.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)clearPicker();
};
addPose.onclick=async()=>{
    const img=stage.querySelector('img');
    if(!img?.naturalWidth||!account||active?.idea||addPose.disabled)return;
    // Capture the decoded frame on screen, never a pending slider position or a batch.
    const job=selection={user:account,signal:session.signal,src:img.src,ratio:img.naturalWidth/img.naturalHeight,destination};
    picker.querySelector('img').src=job.src;
    picker.querySelector('.picked-pose span').textContent=[active.guideTitle,active.title,active.views?el('angle-count').textContent:''].filter(Boolean).join(' · ');
    openTarget.hidden=true;
    confirmPlace.hidden=target.hidden=false;
    confirmPlace.disabled=target.disabled=true;
    createTitle.hidden=true;
    createTitle.disabled=false;
    target.replaceChildren(new Option(tr('Loading moodboards…'),''));
    picker.showModal();
    if(job.destination){
        const board=job.destination.board;
        job.choices=[board];
        target.replaceChildren(new Option(board.title||tr('Untitled Board'),board.id));
        sharing();
        confirmPlace.focus();
        return;
    }
    try {
        const choices=await boardChoices(job.user,job.signal);
        if(selection!==job)return;
        job.choices=choices;
        target.replaceChildren(new Option(tr('Choose a moodboard'),''),new Option(tr('New moodboard'),'new:'));
        for(const board of choices)target.add(new Option(board.title||tr('Untitled Board'),board.id));
        if(!choices.length)target.value='new:';
        target.disabled=false;
        sharing();
        target.focus();
    }catch{
        if(selection===job){
            target.hidden=true;
            el('place-status').textContent=tr('Could not load moodboards. Please try again.');
        }
    }
};
el('place-pose').onsubmit=async e=>{
    e.preventDefault();
    const job=selection;
    if(!job||confirmPlace.disabled||account!==job.user||account!==auth.currentUser)return;
    const board=job.choices.find(b=>b.id===target.value),title=createTitle.value.trim();
    if(!board&&(!title||target.value!=='new:')){createTitle.focus();return;}
    confirmPlace.disabled=target.disabled=createTitle.disabled=true;
    el('place-status').textContent=tr('Saving…');
    try{
        const src=await boardPose(stage.querySelector('img'),job.src);
        if(selection!==job||auth.currentUser!==job.user)return;
        const position=await job.destination?.prepare(job.ratio);
        if(selection!==job||auth.currentUser!==job.user)return;
        const {id,element}=await placePose({...job,board,title,src,position});
        invalidateCache('moodboard_dashboard_');
        invalidateCache('moodboard_board_'+id);
        if(job.destination){
            job.destination.placed(element,src);
            return;
        }
        if(selection!==job)return;
        confirmPlace.hidden=target.hidden=createTitle.hidden=true;
        el('sharing-hint').textContent='';
        el('place-status').textContent=tr('Pose added to moodboard.');
        openTarget.href=window.zhLocale.path('/moodboard/?id='+encodeURIComponent(id));
        openTarget.hidden=false;
        openTarget.focus();
    }catch{
        if(selection===job){
            el('place-status').textContent=tr('Could not add the pose. Reopen the board list and try again.');
            confirmPlace.disabled=false;
        }
    }finally{
        if(selection===job)target.disabled=createTitle.disabled=!!job.destination;
    }
};
