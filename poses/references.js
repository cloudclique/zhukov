// The index and both sizes of every photo belong to the same private edition.
const edition='references-v4';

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
    const pending=new Map(),cache=new Map(),queue=[];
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
                const src='data:image/webp;base64,'+file.bytesValue;
                cache.set(task.key,src);
                if(cache.size>72)cache.delete(cache.keys().next().value);
                task.resolve(src);
            }).catch(task.reject).finally(()=>{
                running--;
                pending.delete(task.key);
                drain();
            });
        }
    }
    return {
        async index(){
            return JSON.parse((await read(edition)).stringValue);
        },
        async directions(){
            return JSON.parse((await read('catalog-v1')).stringValue);
        },
        async image(id,needed,priority=false){
            signal.throwIfAborted();
            if(!/^[a-f0-9]{24}$/.test(id))throw Error('Unknown reference');
            const key=edition+'/images/'+id;
            if(cache.has(key))return cache.get(key);
            if(pending.has(key)){
                const existing=queue.find(task=>task.key===key);
                if(existing){
                    existing.listeners.push(needed);
                    if(priority)queue.unshift(...queue.splice(queue.indexOf(existing),1));
                }
                return pending.get(key);
            }
            const result=new Promise((resolve,reject)=>{
                const task={key,resolve,reject,listeners:[needed]};
                if(priority)queue.unshift(task);
                else queue.push(task);
            });
            pending.set(key,result);
            drain();
            return result;
        }
    };
}
