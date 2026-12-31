import { readPoseFrame } from '/moodboard/pose-frames.65b05dbdd1ec.js?v=2';
import { CLOUDFLARE_WORKER_URL } from '../cloudflare-storage.js';

// Keep the source link but prefer a smaller rendition on the same access route.
export function canvasSource(url, thumb) {
    if (typeof url !== 'string') return '';
    if (thumb && thumb !== url) return thumb;
    if (url.startsWith(CLOUDFLARE_WORKER_URL + '/collections/v1/') && !url.endsWith('_thumb.webp'))
        return url.replace(/\.webp$/, '_thumb.webp');
    if (/^https:\/\/i\.pinimg\.com\/(originals|564x|736x|1200x)\/[^?#]+\.(jpe?g|png|webp)$/i.test(url))
        return url.replace(/\.com\/[^/]+\//i, '.com/474x/');
    return url;
}

// Prioritize what's on screen as the world moves. Keep loaded nodes intact
// when panning back or receiving a board update.
export function canvasImages(viewport,auth){
    const jobs=new Map(),queue=new Set();
    const limit=matchMedia('(pointer:coarse), (max-width:768px)').matches?4:8;
    let running=0,moving=false;
    const observer=new IntersectionObserver(entries=>{
        for(const entry of entries){
            const job=jobs.get(entry.target);
            if(!job||job.state!=='waiting')continue;
            if(entry.isIntersecting){
                job.visible=entry.boundingClientRect.right>0&&entry.boundingClientRect.bottom>0&&
                    entry.boundingClientRect.left<innerWidth&&entry.boundingClientRect.top<innerHeight;
                queue.add(job);
            }else queue.delete(job);
        }
        drain();
    },{root:viewport,rootMargin:'280px'});
    function drain(){
        // Keep a second slot available in case one external host is slow.
        // Still avoid a full batch of decodes for every passing row.
        while(running<(moving?2:limit)&&queue.size){
            let next;
            for(const job of queue){
                next??=job;
                if(job.visible){next=job;break;}
            }
            queue.delete(next);
            observer.unobserve(next.img);
            running++;
            // Release the slot on timeout, but keep listening for a late
            // thumbnail failure so its original URL can still be tried.
            let timeout;
            const stalled=new Promise(resolve=>{timeout=setTimeout(resolve,8000);});
            Promise.race([load(next),stalled]).finally(()=>{
                clearTimeout(timeout);
                running--;
                drain();
            });
        }
    }
    async function load(job){
        const {img,frame,board,user,url}=job;
        job.state='loading';
        job.controller=new AbortController();
        const {signal}=job.controller;
        try{
            const src=frame?await readPoseFrame(board,frame,user,signal):canvasSource(url,job.thumb);
            if(signal.aborted||!src||frame&&user!==auth.currentUser)return;
            try {
                img.src=src;
                await img.decode();
            } catch (error) {
                if (signal.aborted || frame || src===url || !url) throw error;
                img.src=url;
                await img.decode();
            }
            job.state='done';
        }catch{
            if(signal.aborted)return;
            job.state='failed';
            if(job.retries<(frame?2:1)){
                job.retries++;
                job.retry=setTimeout(()=>watch(job),job.retries*1200);
            }
        }
    }
    function watch(job){
        clearTimeout(job.retry);
        job.state='waiting';
        observer.observe(job.img);
    }
    function remove(img){
        const job=jobs.get(img);
        if(!job)return;
        observer.unobserve(img);
        queue.delete(job);
        clearTimeout(job.retry);
        job.controller?.abort();
        jobs.delete(img);
        img.removeAttribute('src');
    }
    function set(img,item,board,placed){
        const frame=item.poseFrame, user=auth.currentUser;
        const old=jobs.get(img);
        if(old&&old.board===board&&old.url===item.content&&old.thumb===item.thumbUrl&&old.frame===frame&&(!frame||old.user===user))return;
        remove(img);
        const job={img,board,frame,url:item.content,thumb:item.thumbUrl,user,retries:0};
        jobs.set(img,job);
        // The placing admin has the committed WebP in memory already.
        // Track it like every other frame so access changes clear it too.
        if(frame&&placed?.frame===frame&&user){
            job.state='done';
            img.src=placed.src;
            return;
        }
        watch(job);
    }
    function clearFrames(){
        for(const job of jobs.values())if(job.frame)remove(job.img);
    }
    window.addEventListener('online',()=>{
        for(const job of jobs.values())if(job.state==='failed')watch(job);
    });
    function setMoving(value){
        moving=value;
        if(!value)drain();
    }
    return {set,remove,clearFrames,setMoving};
}
