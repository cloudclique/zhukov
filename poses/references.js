// Positions correspond to the guide numbers used in the filter and saved pose IDs.
const editions=['references-v4','guide-2','guide-3','guide-4','guide-5','guide-6','guide-7'];

export function picture(item,src){
    const frame=document.createElement('span');
    const img=new Image();
    img.alt=item.title;
    img.decoding='async';
    frame.className='pose-frame';
    img.src=src;
    frame.append(img);
    return frame;
}

// Keep the private documents out of offline persistence. All pending work,
// including queued requests, belongs to one verified admin session.
export function references(database,user,signal){
    const pending=new Map(),cache=new Map(),angles=new Map(),queue=[];
    let running=0;
    async function read(path){
        const token=await user.getIdToken();
        const response=await fetch(database+'adminPoseLibrary/'+path,{
            signal,cache:'no-store',redirect:'error',headers:{Authorization:'Bearer '+token}
        });
        if(!response.ok)throw Error('Pose library unavailable');
        const {fields}=await response.json();
        signal.throwIfAborted();
        return fields.data;
    }
    signal.addEventListener('abort',()=>{
        cache.clear();
        angles.clear();
        for(const task of queue.splice(0))task.reject(signal.reason);
    },{once:true});
    function drain(){
        while(queue.length && running<5 && !signal.aborted){
            const task=queue.shift();
            if(!task.listeners.some(needed=>needed())){
                pending.delete(task.key);
                task.resolve(null);
                continue;
            }
            running++;
            read(task.key).then(file=>{
                const store=task.batch?angles:cache;
                const photos=task.batch?file.arrayValue.values:[file];
                const sources=photos.map(photo=>'data:image/webp;base64,'+photo.bytesValue);
                store.set(task.key,sources);
                if(store.size>(task.batch?6:72))store.delete(store.keys().next().value);
                task.resolve(sources);
            }).catch(task.reject).finally(()=>{
                running--;
                pending.delete(task.key);
                drain();
            });
        }
    }
    function load(key,batch,needed,priority){
        const store=batch?angles:cache;
        if(store.has(key))return store.get(key);
        if(pending.has(key)){
            const existing=queue.find(task=>task.key===key);
            if(existing){
                existing.listeners.push(needed);
                if(priority)queue.unshift(...queue.splice(queue.indexOf(existing),1));
            }
            return pending.get(key);
        }
        const result=new Promise((resolve,reject)=>{
            const task={key,batch,resolve,reject,listeners:[needed]};
            if(priority)queue.unshift(task);
            else queue.push(task);
        });
        pending.set(key,result);
        drain();
        return result;
    }
    return {
        async index(){
            const guides=await Promise.all(editions.map(async (edition,i)=>{
                const {items}=JSON.parse((await read(edition)).stringValue);
                return items.map(item=>({...item,guide:i+1,thumb:item.thumb||item.photo}));
            }));
            return guides.reverse().flat();
        },
        async directions(){
            return JSON.parse((await read('catalog-v1')).stringValue);
        },
        async image(item,needed,detail=false,angle=0,preload=false){
            signal.throwIfAborted();
            const view=angle?item.views[angle-1]:null;
            const id=view?view.key:detail?item.photo:item.thumb;
            if(!/^[a-f0-9]{24}$/.test(id))throw Error('Unknown reference');
            const key=editions[item.guide-1]+(view?'/angles/':'/images/')+id;
            const files=await load(key,!!view,needed,detail&&!preload);
            return files?.[view?.offset??0];
        }
    };
}
