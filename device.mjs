// Units are shared by the mesh and DOM display. Y grows downwards.
// A mesh has no texture downloads. The panel is real HTML in the display plane.
const {PI,sin,cos,atan2,hypot,round,max,min,abs,pow}=Math, tau=PI*2;
const clamp=x=>max(0,min(1,x));
const rgb=h=>[0,2,4].map(i=>parseInt(h.substring(i,i+2),16));
const orange='ff5a16',red='ed3b0b',warm='ff7d32',dark='251e1a',rubber='181819',black='0b0d0d',gray='4b4b49',white='e7dfca',metal='aaa99e',chrome='e2e2db';
export const defaults=[[-.45,.31,0,4.84],[-.38,.29,-.15,4.8],[-.43,.2,.115,4.65]];
export const screens=[
 [0,-.516,1.165,2.52,1.69],
 [0,-.26,.328,2.61,1.88],
 [0,.0,.151,1.797,3.771]
];
export function view(type,rot=defaults[type]){
 const [ya,pi,ro,d]=rot, a=cos(ya),b=sin(ya),c=cos(pi),e=sin(pi),s=sin(ro),t=cos(ro);
 const basis=[t*a+s*e*b,-s*c,t*b-s*e*a,s*a-t*e*b,t*c,s*b+t*e*a,-b*c,-e,c*a];
 const offset=type===0?[-.54*b,.083,-.5]:[0,0,0];
 return {basis,offset,d};
}
export function display(type,rot){
 const {basis:[a,b,c,d,e,f],offset,d:size}=view(type,rot);
 let [x,y,z,w,h]=screens[type];x+=offset[0];y+=offset[1];z+=offset[2];
 const num=n=>Number(n.toFixed(6));
 return {width:num(100*w/size)+'%',height:num(100*h/size)+'%',left:num(50+(100*(a*x+b*y+c*z)-50*w)/size)+'%',top:num(50+(100*(d*x+e*y+f*z)-50*h)/size)+'%',transform:'matrix('+[a,d,b,e,0,0].map(num).join(',')+')'}
}
export function model(type=0){
 const buf=[],indices=[];
 let part=0;
 function pt(x,y,z,nx,ny,nz,color,spec,ao){
  buf.push(x,y,z,nx,ny,nz,color[0]*ao,color[1]*ao,color[2]*ao,spec,part);
  return buf.length/11-1;
 }
 const face=(a,b,c)=>indices.push(a,b,c);
 const quad=(a,b,c,d)=>indices.push(a,b,c,b,d,c);
 // Rounded rectangles swept around a bevel, with independent section and edge radii.
 function box(x,y,z,w,h,d,r,color,edge=.01,finish=.18,axis=0,segments=6){
  const col=rgb(color),q=min(w/2,h/2),R=min(r,q),f=min(edge,R,d/2);
  const map=(u,v,l)=>axis===1?[l,v,-u]:axis===2?[u,-l,v]:[u,v,l];
  const N=4*(segments+1);
  let first,last;
  const ring=(theta,dir)=>{
   const a=cos(theta),b=sin(theta)*dir;
   const rad=R-f+f*a,zz=(d/2-f)*dir+f*b;
   const start=buf.length/11;
   for(let k=0;k<4;k++)for(let j=0;j<=segments;j++){
    const phase=(k+j/segments)*PI/2,nx=cos(phase),ny=sin(phase);
    const u=(w/2-R)*(k===0||k===3?1:-1)+nx*rad;
    const v=(h/2-R)*(k<2?1:-1)+ny*rad;
    const [X,Y,Z]=map(u,v,zz);
    const [i,l,m]=map(nx*a,ny*a,b);
    const shadow=type===0&&part===0?1-.24*clamp((y+Y-.33)*1.3):1;
    pt(x+X,y+Y,z+Z,i,l,m,col,finish,shadow);
   }
   if(first==null)first=start;
   if(last!=null)for(let j=0;j<N;j++){
    const next=(j+1)%N;quad(last+j,start+j,last+next,start+next);
   }
   last=start;
  };
  const rounds=segments>=6?5:2;
  for(let j=rounds;j>=0;j--)ring(j/rounds*PI/2,-1);
  for(let j=0;j<=rounds;j++)ring(j/rounds*PI/2,1);
  for(const start of [first,last]){
   const [X,Y,Z]=map(0,0,(start===first?-d:d)/2);
   const [nx,ny,nz]=map(0,0,start===first?-1:1);
   const center=pt(x+X,y+Y,z+Z,nx,ny,nz,col,finish,1);
   for(let j=0;j<N;j++)face(start+j,start+(j+1)%N,center);
  }
 }
 const key=(x,y,z,w,h,d,r,col,e=.005,ax=0)=>box(x,y,z,w,h,d,r,col,e,.14,ax,2);
 const circle=(x,y,z,r,d,col,edge=.012,spec=.5)=>box(x,y,z,2*r,2*r,d,r,col,edge,spec,0,9);
 if(type===0){
  // Rubber feet, recessed plinth, deep case, and split shell.
  box(0,1.025,-.06,2.72,.19,1.79,.074,'31251d',.04);
  box(0,.9,-.06,2.94,.21,1.87,.103,'c52e06',.071);
  box(0,-.315,-.248,3.12,2.56,1.57,.263,'fc500f',.14);
  box(0,-.315,.481,3.122,2.56,.115,.248,'782007',.02);
  box(0,-.315,.774,3.17,2.605,.553,.257,orange,.105,.28,0,9);
  // Dark orange recess and the distinct black rolled lip of the glass.
  box(0,-.516,1.048,2.879,2.047,.06,.207,'ff7932',.023,.22,0,9);
  box(0,-.516,1.085,2.83,2.001,.06,.22,'992006',.029,.14,0,9);
  box(0,-.516,1.103,2.764,1.928,.08,.2,'282522',.038,.34,0,10);
  box(0,-.516,1.14,2.64,1.805,.043,.167,'0c0f0e',.019,.25,0,9);
  // Long bank of injection-moulded cooling fins on both sides.
  for(const dir of [-1,1]){
   for(let j=0;j<14;j++){
    const z=-.758+j*.081;
    key(dir*1.561,-.698,z,.051,1.05,.012,.024,'ff7630',.006,1);
    key(dir*1.568,-.702,z,.038,1.037,.01,.017,'752108',.004,1);
    key(dir*1.574,-.71,z,.024,1.01,.006,.012,'320f05',.003,1);
   }
   for(let j=0;j<5;j++)key(dir*1.561,.419+j*.059,-.18,.95,.024,.014,.01,'812508',.005,1);
   for(const z of [-.76,.295]){
    box(dir*1.56,.235,z,.082,.082,.024,.041,'a5310e',.005,.15,1);
    box(dir*1.575,.235,z,.04,.04,.01,.02,metal,.004,.55,1);
   }
  }
  for(let j=0;j<21;j++)key(-1.09+j*.109,-1.596,-.30,.052,.875,.012,.026,'631a07',.006,2);
  // Speaker grille and recessed controls.
  for(let j=0;j<13;j++){
   const x=-1.27+j*.052;
   key(x,.629,1.053,.034,.219,.011,.015,'ff7e32');
   key(x,.622,1.061,.021,.205,.012,.010,'501406');
  }
  key(.01,.625,1.055,1.056,.123,.019,.048,'c63207');
  key(.01,.619,1.066,1.02,.069,.021,.028,'351f16');
  key(.01,.613,1.077,.968,.022,.007,.011,'0d0e0d');
  circle(.738,.615,1.054,.052,.025,'ad330d');
  circle(.738,.615,1.069,.034,.019,'442815');
  circle(.738,.615,1.082,.022,.012,'cdff8b');
  circle(1.142,.613,1.061,.189,.034,'bd310a');
  circle(1.142,.613,1.085,.168,.049,'3d2016');
  circle(1.142,.613,1.134,.14,.105,'393533',.022);
  for(let j=0;j<32;j++){
   const u=tau*j/32;
   key(1.142+.14*cos(u),.613+.14*sin(u),1.137,.012,.012,.08,.005,'181716');
  }
  circle(1.142,.613,1.19,.129,.026,'252321');
  key(1.142,.533,1.205,.013,.074,.009,.005,white);
  // A separate, full mechanical keyboard with recessed travel and stepped rows.
  part=1;
  const ky=2.047;
  box(0,1.047,ky,3.53,1.193,.133,.115,'a8330e',.05,.18,2);
  box(0,.965,ky,3.56,1.214,.17,.123,orange,.056,.27,2);
  key(0,.878,ky,3.375,1.025,.033,.069,'7f230c',.013,2);
  key(0,.864,ky,3.338,.991,.034,.067,'341f18',.009,2);
  const layout=[[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,2],[1.5,1,1,1,1,1,1,1,1,1,1,1,1,1,1,2.5],[1.85,1,1,1,1,1,1,1,1,1,1,1,1,1,3.15],[2.25,1,1,1,1,1,1,1,1,1,1,1,2.75,1,1],[1.4,1.4,1.4,7,1.4,1.4,1,1,1,1]];
  layout.forEach((row,i)=>{
   let left=-9;
   for(const [j,width] of row.entries()){
    const x=(left+width/2)*.181,z=ky+(i-2)*.194,y=.783+.013*i;
    left+=width;
    const hot=i===0&&j===0||i===2&&j===row.length-1;
    const alt=j===0||j===row.length-1||i===4&&j!==3||i===3&&j>11;
    const col=hot?'ff6b1c':alt?'44423d':'f7edd6';
    key(x,y,z,width*.181-.012,.171,.143,.031,hot?'ba3003':alt?'242320':'a29788',.011,2);
    key(x,y-.052,z,width*.181-.024,.154,.067,.028,col,.023,2);
    if(i<4||j!==3){
     const ink=hot||alt?'efe4ce':'655d55';
     key(x-.022,y-.087,z-.017,.025,.012,.003,.002,ink,.001,2);
     key(x-.03,y-.087,z-.003,.008,.025,.003,.002,ink,.001,2);
    }
   }
  });
 }

 if(type===1){
  // A removable data cartridge. Gold edge contacts and keyed guide tracks.
  box(0,-.068,0,3.19,3.435,.46,.22,'292a2c',.113,.36);
  box(0,-.056,.092,3.25,3.48,.366,.205,'434447',.093,.38);
  box(0,-.037,.262,3.115,3.285,.051,.166,'232426',.025);
  box(0,-.26,.284,2.774,2.04,.042,.079,'111214',.02);
  box(0,-.26,.307,2.705,1.973,.033,.057,'ebe5d3',.015);
  for(const direction of [-1,1]){
   for(const y of [-1.46,1.422]){
    circle(1.311*direction,y,.292,.098,.034,'18191b');
    circle(1.311*direction,y,.314,.066,.025,'b6b6b2');
    key(1.311*direction,y,.329,.078,.016,.006,.006,'383939');
    key(1.311*direction,y,.330,.016,.078,.006,.006,'383939');
   }
   for(let j=0;j<13;j++)key(direction*1.624,-.97+j*.132,.095,.201,.042,.022,.02,black,.009,1);
  }
  for(let j=0;j<8;j++)key(0,.878+j*.083,.312,2.02,.045,.09,.021,'4e4d4f',.018);
  key(0,1.675,0,2.364,.244,.292,.052,black);
  key(0,1.847,.043,2.275,.252,.121,.029,'293630');
  for(let j=0;j<28;j++)if(j!==7)key(-1.08+j*.08,1.867,.112,.059,.194,.021,.009,'f7c762');
  key(0,-1.466,.306,1.34,.074,.046,.031,orange);
 }
 if(type===2){
  // Pocket device with rounded aluminium frame, antenna breaks and glass.
  box(0,0,-.012,1.98,3.968,.243,.293,'536fcc',.08,.74,0,10);
  box(0,0,.0,1.954,3.948,.235,.285,'253ea8',.053,.79,0,10);
  box(0,0,.099,1.91,3.892,.074,.257,'101120',.032,.64,0,10);
  box(0,0,.129,1.843,3.817,.042,.227,'e9ecfa',.019,.45,0,10);
  for(const dir of [-1,1])for(const y of [-1.46,1.46]){
    key(.985*dir,y,-.005,.138,.025,.016,.01,'0d195d',.006,1);
  }
  key(.991,-.616,.0,.099,.69,.083,.034,'415ddc',.021,1);
  key(.991,.184,.0,.099,.375,.083,.034,'344ab2',.021,1);
  key(-.991,-.442,.0,.083,.438,.068,.03,'344ab2',.021,1);
  key(0,1.981,-.016,.352,.081,.023,.038,black,.008,2);
  for(let i=0;i<6;i++)key(.435+i*.062,1.984,-.006,.031,.031,.023,.015,black,.008,2);
 }
 return {type,points:new Float32Array(buf),ids:new Uint32Array(indices)};
}

export function project(mesh,rot,travel=0,result=new Float32Array(mesh.points.length/11*6)){
 const {basis:[a,b,c,d,e,f,g,h,i],offset:[cx,cy,cz],d:size}=view(mesh.type,rot);
 const light=mesh.points;
 for(let j=0,u=0;j<light.length;j+=11,u+=6){
  const key=light[j+10],x=light[j]+cx,y=light[j+1]+cy+(key?.196*travel:0),z=light[j+2]+cz+key*travel*.33;
  const px=a*x+b*y+c*z,py=d*x+e*y+f*z,pz=g*x+h*y+i*z;
  const nx=light[j+3],ny=light[j+4],nz=light[j+5];
  const l=a*nx+b*ny+c*nz,m=d*nx+e*ny+f*nz,n=g*nx+h*ny+i*nz;
  const sun=clamp(-.59*l-.64*m+.52*n),sky=clamp(-m),soft=clamp(.86*l-.45*m+.2*n);
  const glossy=clamp(-.344*l-.436*m+.833*n);
  const sheen=light[j+9]*(132*pow(glossy,19)+76*pow(soft,14)+51*pow(sky,8)+45*pow(1-abs(n),4));
  const fall=clamp(.73-y*.23-px*.1);
  const lum=.51+.46*sun+.184*sky+.118*soft+.121*fall;
  const shadow=key?clamp((z-.85)*2)*.096+.91:1;
  result[u]=.5+px/size;result[u+1]=.5+py/size;result[u+2]=pz;
  result[u+3]=light[j+6]*lum*shadow+sheen;
  result[u+4]=light[j+7]*lum*shadow+sheen;
  result[u+5]=light[j+8]*lum*shadow+sheen;
 }
 return result;
}

export function rasterize(mesh,size){
 const v=new Float32Array(mesh.points.length/11*6),order=mesh.ids;
 const out=new Uint8ClampedArray(size*size*4),depth=new Float32Array(size*size);
 return (rot,travel=0)=>{
  out.fill(0);depth.fill(-50);
  project(mesh,rot,travel,v);
  for(let k=0;k<v.length;k+=6){v[k]*=size;v[k+1]*=size}
  for(let k=0;k<order.length;k+=3){
   const a=order[k]*6,b=order[k+1]*6,c=order[k+2]*6;
   const ax=v[a],ay=v[a+1],bx=v[b],by=v[b+1],cx=v[c],cy=v[c+1];
   const dx=bx-ax,dy=by-ay,ex=cx-ax,ey=cy-ay,area=dx*ey-ex*dy;
   if(abs(area)<.00001)continue;
   const x0=max(0,Math.ceil(min(ax,bx,cx))),x1=min(size-1,max(ax,bx,cx)|0);
   const y0=max(0,Math.ceil(min(ay,by,cy))),y1=min(size-1,max(ay,by,cy)|0);
   if(x1<x0||y1<y0)continue;
   const ux=ey/area,uy=-ex/area,vx=-dy/area,vy=dx/area;
   const z=v[a+2],dz=v[b+2]-z,ez=v[c+2]-z;
   for(let y=y0;y<=y1;y++){
    let m=ux*(x0-ax)+uy*(y-ay),n=vx*(x0-ax)+vy*(y-ay),j=y*size+x0;
    for(let x=x0;x<=x1;x++,j++,m+=ux,n+=vx){
     if(m<-.00001||n<-.00001||m+n>1.00001)continue;
     const hit=z+dz*m+ez*n;
     if(hit<=depth[j])continue;
     depth[j]=hit;const q=j*4,t=1-m-n;
     for(let f=0;f<3;f++)out[q+f]=t*v[a+3+f]+m*v[b+3+f]+n*v[c+3+f];
     out[q+3]=255;
    }
   }
  }
  return out;
 };
}
