// Orthographic figure studies. The skeleton and view are independent, so
// changing the camera never changes the model's pose.
const add = (a,b) => a.map((v,i)=>v+b[i]);
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const mul = (a,s) => a.map(v=>v*s);
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];
const unit = (v,r=1) => mul(v,r/(Math.hypot(...v)||1));
const X=[1,0,0], Y=[0,1,0], Z=[0,0,1];
const radians = Math.PI/180;
function rotation(pitch,lean,yaw) {
    const [a,b,c]=[pitch,lean,yaw].map(v=>v*radians);
    const [sa,sb,sc]=[a,b,c].map(Math.sin), [ca,cb,cc]=[a,b,c].map(Math.cos);
    return ([x,y,z]) => {
        const u=x*cc+z*sc, v=z*cc-x*sc;
        const h=y*ca-v*sa;
        return [u*cb+h*sb,h*cb-u*sb,y*sa+v*ca];
    };
}

// Two-link arm with a pole vector to choose which way the elbow bends.
function arm(origin, goal, pole) {
    const d=sub(goal,origin), n=unit(d);
    const r=Math.max(9,Math.min(56.9,Math.hypot(...d)));
    const along=(30*30-27*27+r*r)/(2*r);
    const offset=unit(cross(n,cross(sub(pole,origin),n)),Math.sqrt(Math.max(0,900-along*along)));
    return [add(origin,add(mul(n,along),offset)),add(origin,mul(n,r))];
}

// Packed vertices from the studio OBJ. Each vertex is weighted between
// two of the fifteen rigid transforms, followed by indexed triangles.
export function unpack(bytes){
    const ints=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
    const count=ints[0],faces=ints[1];
    if(count<=0||faces<=0||ints.length!==2+5*count+3*faces) throw Error('Invalid pose mesh');
    return {count,vertices:ints.subarray(2,2+5*count),indices:ints.subarray(2+5*count)};
}

function align(from,to) {
    const a=unit(from),b=unit(to),v=cross(a,b),c=dot(a,b);
    if(c<-.9999) return ([x,y,z])=>[x,-y,-z];
    return p=>add(add(mul(p,c),cross(v,p)),mul(v,dot(v,p)/(1+c)));
}
function matrix(from,to,rotate) {
    const [u,v,w]=[X,Y,Z].map(rotate);
    const t=sub(to,rotate(from));
    return [...u,...v,...w,...t];
}
function skin(mesh,joints,male,upper) {
    const {count,vertices:v,indices}=mesh;
    const points=new Float32Array(count*3),show=new Uint8Array(count);
    for(let i=0,k=0;i<count;i++,k+=5){
        let x=v[k]/128,y=v[k+1]/128,z=v[k+2]/128;
        const j=v[k+3],a=joints[j>>4],b=joints[j&15],t=v[k+4]/255;
        const arm=[3,4,5,9,10,11].includes(j&15);
        if(upper&&!arm&&y<99)continue;
        if(upper&&!arm&&y<110)y=110;
        show[i]=1;
        if(male){
            // A second proportion study derived from the same neutral mesh.
            const chest=Math.max(0,Math.min(1,(y-101)/22,(168-y)/12));
            if(!arm){
                x*=1+chest*.19-.095*Math.max(0,1-Math.abs(104-y)/42);
                if(z>0)z*=1-.39*Math.max(0,1-Math.abs(y-142)/13);
            }
        }
        for(let l=0;l<3;l++){
            points[3*i+l]=(1-t)*(x*a[l]+y*a[3+l]+z*a[6+l]+a[l+9])
                +t*(x*b[l]+y*b[l+3]+z*b[6+l]+b[l+9]);
        }
    }
    const active=upper?[]:indices;
    if(upper)for(let i=0;i<indices.length;i+=3){
        if(show[indices[i]]&&show[indices[i+1]]&&show[indices[i+2]])active.push(indices[i],indices[i+1],indices[i+2]);
    }
    return {points,indices:active,show,color:male?[103,122,131]:[182,125,105]};
}
function stool(){
    const points=[],indices=[];
    function cylinder(x,z,x1,z1,y,y1,r){
        const base=points.length/3, n=20;
        for(let i=0;i<n;i++){
            const a=Math.PI*2*i/n, dx=r*Math.sin(a),dz=r*Math.cos(a);
            const k=base+i*2,l=base+(i+1)%n*2;
            points.push(x+dx,y,z+dz,x1+dx,y1,z1+dz);
            indices.push(k,l,k+1,l,l+1,k+1);
            if(i>0&&i<n-1)indices.push(base+1,k+1,l+1,base,l,k);
        }
    }
    cylinder(0,0,0,0,-15,-11,25);
    for(const x of [-14,14])for(const z of [-14,14])cylinder(x*1.35,z*1.35,x,z,-61,-15,1.55);
    return {points,indices,color:[103,84,66]};
}
function actorMesh(data,row,sex,mesh,actor){
    const [,gesture,left,right,pitch,lean,twist,look,,mode,other]=row;
    const male=sex==='male'||(sex==='both'&&actor===1);
    const dir=actor?-1:1;
    const [distance,heading,depth]=({
        pair0:[22,8,2],pair1:[28,68,0],pair2:[28,5,11],pair3:[16,-86,1],
        pair4:[39,68,0],pair5:[26,10,7],pair6:[46,72,8],pair7:[15,8,22],
        pair8:[26,10,1],pair9:[27,48,8],duet0:[39,-24,8],duet1:[34,67,26],
        duet2:[37,14,9],duet3:[30,4,0],duet4:[50,64,3],duet5:[35,-8,6],
        duet6:[52,8,3],duet7:[29,-37,17],duet8:[34,8,4],duet9:[48,63,0]
    })[mode]||[0,0,0];
    const turn=rotation(0,0,dir*heading);
    const roll=mode==='back'?rotation(-90,0,0):mode==='front'?rotation(90,0,0):
        mode==='side'?rotation(0,90,0):v=>v;
    const transform=v=>turn(roll([v[0]*dir,v[1],v[2]]));
    const body=rotation(pitch,lean,twist);
    const head=rotation(mode==='front'?-22:pitch*.38,lean*.65,twist+look);
    const rest=[0,106,-1],headBase=[0,161,-3.3];
    const joints=[matrix(rest,[0,0,0],v=>v),matrix(rest,[0,0,0],body),
        matrix(headBase,body(sub(headBase,rest)),head)];
    const [lh,rh]=data.gestures[actor?other:gesture];
    for(const s of [-1,1]){
        const original=[[16*s,153,-5],[18*s,126,-6],[25*s,100,0],[24*s,86,4]];
        const shoulder=body([s*(male?19:16),47,-4]);
        const name=s<0?lh:rh, h=data.hands[name];
        const local=i=>body([s*h[i],h[i+1],h[i+2]]);
        const correction=({collar:-6,lip:-1,chin:0,cheek:0,ear:1})[name]??5;
        const target=add(local(0),body([0,correction,0]));
        const [elbow,wrist]=arm(shoulder,target,local(3));
        const palm=add(wrist,unit(add(unit(local(6)),mul(unit(sub(wrist,elbow)),.72)),15));
        if((mode==='floor'||mode==='pair6'||mode==='duet8')&&palm[1]<-11) {
            wrist[1]=Math.max(wrist[1],-9);palm[1]=-10;palm[0]+=s*10;
        }
        const hip=[s*8,0,0];
        const leg=data.legs[actor&&mode==='duet3'?'down':s<0?left:right];
        const legDir=(i,r)=>unit([leg[i]*s,leg[i+1],leg[i+2]],r);
        const knee=add(hip,legDir(0,44)), ankle=add(knee,legDir(3,50));
        const along=unit(sub(ankle,knee));
        const tucked=along[2]<-.78&&['kneel','duet3','pair4'].includes(mode);
        const toe=add(ankle,unit(tucked?[s*.1,.06,-1]:[s*.15,along[2]-.45,-along[1]],17));
        function chain(old,now){
            for(let i=0;i<3;i++){
                const v=sub(old[i+1],old[i]),w=sub(now[i+1],now[i]);
                const aim=align(v,w);
                const stretch=Math.hypot(...w)/Math.hypot(...v)-1;
                const correct=mul(v,stretch/dot(v,v));
                joints.push(matrix(old[i],now[i],p=>aim(add(p,mul(correct,dot(p,v))))));
            }
        }
        chain(original,[shoulder,elbow,wrist,palm]);
        chain([[8*s,106,-1],[7*s,62,-2.8],[6*s,12,-5.7],[7*s,2,9]],[hip,knee,ankle,toe]);
    }
    const group=[skin(mesh,joints,male,mode==='crop')];
    if(['chair','pair8','duet4'].includes(mode))group.push(stool());
    let floor=Infinity;
    for(const {points:p,show} of group)for(let i=0;i<p.length;i+=3){
        if(show&&!show[i/3])continue;
        const [x,y,z]=transform([p[i],p[i+1],p[i+2]]);
        floor=Math.min(floor,y);
        p[i]=x-dir*distance;p[i+1]=y;p[i+2]=z+dir*depth;
    }
    for(const item of group){
        const p=item.points;
        for(let i=1;i<p.length;i+=3)p[i]-=floor;
        item.flip=dir;
        if(actor&&!male)item.color=[130,97,96];
        if(actor&&sex==='male')item.color=[83,98,94];
    }
    return group;
}
export function figure(data,row,sex,mesh=data.mesh){
    const parts=actorMesh(data,row,sex,mesh,0);
    if(row[10])parts.push(...actorMesh(data,row,sex,mesh,1));
    return parts;
}

// One orthographic depth buffer per render, no graphics contexts kept alive
// per card. Interpolate the normals over triangle faces for smooth shading.
export function render(canvas,parts,yaw,tilt,ink,width=320,height=380){
    const view=rotation(tilt,0,-yaw);
    const [u,v,w]=[X,Y,Z].map(view);
    let xmin=Infinity,ymin=Infinity,xmax=-Infinity,ymax=-Infinity;
    const items=parts.map(({points:p,indices:f,show,color,flip})=>{
        const q=new Float32Array(p.length),norm=new Float32Array(p.length);
        for(let i=0;i<p.length;i+=3){
            if(show&&!show[i/3])continue;
            for(let j=0;j<3;j++)q[i+j]=u[j]*p[i]+v[j]*p[i+1]+w[j]*p[i+2];
            xmin=Math.min(xmin,q[i]);xmax=Math.max(xmax,q[i]);
            ymin=Math.min(ymin,q[i+1]);ymax=Math.max(ymax,q[i+1]);
        }
        for(let i=0;i<f.length;i+=3){
            const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3;
            const x=q[b]-q[a],y=q[b+1]-q[a+1],z=q[b+2]-q[a+2];
            const h=q[c]-q[a],k=q[c+1]-q[a+1],m=q[c+2]-q[a+2];
            const nx=(y*m-z*k)*flip,ny=(z*h-x*m)*flip,nz=(x*k-y*h)*flip;
            for(let j=i;j<i+3;j++){
                const n=f[j]*3;norm[n]+=nx;norm[n+1]+=ny;norm[n+2]+=nz;
            }
        }
        return {q,f,norm,color};
    });
    const s=Math.min(width*.88/(xmax-xmin),height*.88/(ymax-ymin));
    const ox=(width-(xmin+xmax)*s)/2,oy=(height+(ymin+ymax)*s)/2;
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(width,height),buf=pixels.data;
    const depth=new Float32Array(width*height).fill(-1e5);
    for(const {q,f,norm,color} of items){
        const light=new Float32Array(q.length/3);
        for(let i=0;i<q.length;i+=3){
            q[i]=ox+s*q[i];q[i+1]=oy-s*q[i+1];
            const a=norm[i],b=norm[i+1],c=norm[i+2];
            const len=Math.sqrt(a*a+b*b+c*c)||1;
            const lambert=(-.51*a+.69*b+.51*c)/len;
            light[i/3]=.60+.56*Math.max(-.25,lambert)+.1*b/len+.11*Math.pow(Math.max(0,lambert),12);
        }
        for(let i=0;i<f.length;i+=3){
            const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3;
            const ax=q[a],ay=q[a+1],bx=q[b],by=q[b+1],cx=q[c],cy=q[c+1];
            const x0=Math.ceil(Math.min(ax,bx,cx)),x1=Math.max(ax,bx,cx),y1=Math.max(ay,by,cy);
            const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
            if(Math.abs(det)<.00001)continue;
            for(let y=Math.ceil(Math.min(ay,by,cy));y<=y1;y++)for(let x=x0;x<=x1;x++){
                const r=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/det;
                if(r<-.00001)continue;
                const t=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/det,h=1-t-r;
                if(t<-.00001||h<-.00001)continue;
                const k=y*width+x,z=r*q[a+2]+t*q[b+2]+h*q[c+2];
                if(z<=depth[k])continue;
                depth[k]=z;
                const lum=r*light[a/3]+t*light[b/3]+h*light[c/3];
                for(let j=0;j<3;j++)buf[k*4+j]=ink?221+31*lum:color[j]*lum+10;
                buf[k*4+3]=255;
            }
        }
    }
    if(ink){
        const step=Math.max(1,Math.round(width/290));
        for(let k=0;k<depth.length;k++){
            const z=depth[k];
            if(z<-1e4)continue;
            if(z-Math.min(depth[k-step],depth[k+step],depth[k-step*width],depth[k+step*width])>2.8)
                buf[k*4]=buf[k*4+1]=buf[k*4+2]=36;
        }
    }
    ctx.putImageData(pixels,0,0);
}
