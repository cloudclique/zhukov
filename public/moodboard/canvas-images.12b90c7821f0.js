import { readPoseFrame } from '/moodboard/pose-frames.f42c8892a6ae.js?v=1';

// Prioritize what's on screen as the world moves. Keep loaded nodes intact
// when panning back or receiving a board update.
export function canvasImages(viewport,auth){
    const jobs=new Map(),queue=new Set();
    const limit=matchMedia('(pointer:coarse), (max-width:768px)').matches?4:8;
    let running=0;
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
        while(running<limit&&queue.size){
            let next;
            for(const job of queue){
                next??=job;
                if(job.visible){next=job;break;}
            }
            queue.delete(next);
            observer.unobserve(next.img);
            running++;
            load(next).finally(()=>{running--;drain();});
        }
    }
    async function load(job){
        const {img,frame,board,user,url}=job;
        job.state='loading';
        job.controller=new AbortController();
        const {signal}=job.controller;
        try{
            const src=frame?await readPoseFrame(board,frame,user,signal):url;
            if(signal.aborted||!src||frame&&user!==auth.currentUser)return;
            img.src=src;
            // Do not let a stalled third-party host block all subsequent photos.
            let timeout;
            try{
                await Promise.race([img.decode(),new Promise(resolve=>{timeout=setTimeout(resolve,8000);})]);
            }finally{clearTimeout(timeout);}
            job.state='done';
        }catch{
            if(signal.aborted)return;
            job.state='failed';
            if(frame&&job.retries++<2){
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
    function set(img,item,board){
        const frame=item.poseFrame, user=auth.currentUser;
        const old=jobs.get(img);
        if(old&&old.board===board&&old.url===item.content&&old.frame===frame&&(!frame||old.user===user))return;
        remove(img);
        const job={img,board,frame,url:item.content,user,retries:0};
        jobs.set(img,job);
        watch(job);
    }
    function clearFrames(){
        for(const job of jobs.values())if(job.frame)remove(job.img);
    }
    window.addEventListener('online',()=>{
        for(const job of jobs.values())if(job.state==='failed')watch(job);
    });
    return {set,remove,clearFrames};
}
