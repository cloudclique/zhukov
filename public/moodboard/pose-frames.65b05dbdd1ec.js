// Only the selected WebP goes on a board. Keep frame bytes out of the
// Firestore SDK's persistent cache, the board document and the public gallery.
import { firebaseConfig } from '../firebase-config.js';

const root='projects/'+firebaseConfig.projectId+'/databases/(default)/documents';
const api='https://firestore.googleapis.com/v1/'+root;
async function request(path,user,signal,body){
    const headers={};
    if(user)headers.Authorization='Bearer '+await user.getIdToken();
    if(body)headers['Content-Type']='application/json';
    const response=await fetch(api+path,{
        signal,headers,cache:'no-store',redirect:'error',
        ...(body?{method:'POST',body:JSON.stringify(body)}:{})
    });
    if(!response.ok)throw Error('Moodboard request failed ('+response.status+')');
    return response.json();
}

async function list(path,fields,user,signal){
    const rows=[];
    const params=new URLSearchParams({pageSize:'100'});
    for(const field of fields)params.append('mask.fieldPaths',field);
    do{
        const page=await request(path+'?'+params,user,signal);
        rows.push(...(page.documents||[]));
        if(!page.nextPageToken)break;
        params.set('pageToken',page.nextPageToken);
    }while(true);
    return rows;
}

export async function boardChoices(user,signal){
    const rows=await list('/moodboards',['title','viewViaUrl','updatedAt'],user,signal);
    return rows.map(({name,fields={}})=>({
        id:name.split('/').pop(),title:fields.title?.stringValue,
        shared:fields.viewViaUrl?.booleanValue===true,updated:fields.updatedAt?.stringValue||''
    })).sort((a,b)=>b.updated.localeCompare(a.updated));
}

function placement(elements,ratio){
    const height=Math.round(Math.min(400,540/ratio));
    const width=Math.round(height*ratio);
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,zIndex=10;
    for(const {mapValue} of elements){
        const f=mapValue.fields;
        const num=k=>Number(f[k]?.doubleValue??f[k]?.integerValue??0);
        const w=num('width'),h=num('height'),x=num('x')+w/2,y=num('y')+h/2;
        const rad=num('rotation')*Math.PI/180;
        const cos=Math.abs(Math.cos(rad)),sin=Math.abs(Math.sin(rad));
        const dx=(w*cos+h*sin)/2,dy=(h*cos+w*sin)/2;
        left=Math.min(left,x-dx);top=Math.min(top,y-dy);
        right=Math.max(right,x+dx);bottom=Math.max(bottom,y+dy);
        zIndex=Math.max(zIndex,num('zIndex')+1);
    }
    let x=3000-width/2,y=3000-height/2;
    if(elements.length){
        const placeRight=right-left<=1.5*(bottom-top);
        x=placeRight?right+24:left;
        y=placeRight?top:bottom+24;
    }
    return {x:Math.round(x),y:Math.round(y),width,height,zIndex:Math.ceil(zIndex),rotation:0};
}

const string=stringValue=>({stringValue});
const array=values=>({arrayValue:{values}});
const key=()=>crypto.randomUUID().replaceAll('-','');
export async function placePose({board,title,user,signal,src,ratio,position}){
    if(!user||!src.startsWith('data:image/webp;base64,')||!(ratio>0))throw Error('Missing frame');
    const id=board?.id||key(),frame=key();
    const name=root+'/moodboards/'+id;
    let elements=[],precondition={exists:false};
    if(board){
        const doc=await request('/moodboards/'+encodeURIComponent(id)+'?mask.fieldPaths=elements&mask.fieldPaths=viewViaUrl',user,signal);
        if((doc.fields?.viewViaUrl?.booleanValue===true)!==board.shared)throw Error('Sharing changed');
        elements=doc.fields?.elements?.arrayValue?.values||[];
        precondition={updateTime:doc.updateTime};
    }
    const coords=placement(elements,ratio);
    if(position)Object.assign(coords,position);
    const item={id:string('pose_'+frame),type:string('image'),poseFrame:string(frame)};
    for(const [k,v] of Object.entries(coords))item[k]={integerValue:String(v)};
    const now=string(new Date().toISOString());
    const fields=board?{updatedAt:now}:{
        title:string(title),description:string(''),creatorUid:string(user.uid),creatorEmail:string(user.email||''),
        createdAt:now,updatedAt:now,trustedUsers:array([string(user.uid)]),trustedEmails:array([]),
        viewViaUrl:{booleanValue:false},drawingPaths:array([]),groups:array([])
    };
    // Commit both changes together. Never replace a board or overwrite concurrent edits.
    await request(':commit',user,signal,{writes:[
        {update:{name:name+'/poseFrames/'+frame,fields:{data:{bytesValue:src.split(',')[1]}}},currentDocument:{exists:false}},
        {update:{name,fields},currentDocument:precondition,
         ...(board?{updateMask:{fieldPaths:['updatedAt']}}:{}),
         updateTransforms:[
            {fieldPath:'elements',appendMissingElements:{values:[{mapValue:{fields:item}}]}},
            {fieldPath:'poseFrameIds',appendMissingElements:{values:[string(frame)]}}
         ]}
    ]});
    return {id,element:{id:item.id.stringValue,type:'image',poseFrame:frame,...coords}};
}

export async function readPoseFrame(boardId,frame,user,signal){
    if(!/^[a-f0-9]{32}$/.test(frame))throw Error('Invalid pose');
    const doc=await request('/moodboards/'+encodeURIComponent(boardId)+'/poseFrames/'+frame,user,signal);
    return 'data:image/webp;base64,'+doc.fields.data.bytesValue;
}

// Retain removed frames for undo while the board exists. Its access list
// excludes removed items. Firestore does not delete subcollections with a parent.
export async function removeBoardFrames(boardId,user){
    const path='/moodboards/'+encodeURIComponent(boardId)+'/poseFrames';
    const docs=await list(path,['frameId'],user);
    while(docs.length){
        const writes=docs.splice(0,200).map(({name})=>({delete:name}));
        await request(':commit',user,undefined,{writes});
    }
}
