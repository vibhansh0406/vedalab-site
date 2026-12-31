import {model,rasterize,view} from './device.mjs';

// A single offscreen context. The display contents stay in the DOM so the
// launch action remains a normal keyboard and touch target.
function graphics(mesh) {
 const surface=new OffscreenCanvas(1,1);
 const gl=surface.getContext('webgl',{alpha:true,antialias:true,depth:true,powerPreference:'low-power'});
 if(!gl)return;
 const program=gl.createProgram();
 function compile(stage,source){
  const shader=gl.createShader(stage);
  gl.shaderSource(shader,source);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error('Shader unavailable');
  gl.attachShader(program,shader);
 }
 compile(gl.VERTEX_SHADER,`
  attribute vec3 point,normal,paint;
  attribute float spec,key;
  uniform mat3 basis;
  uniform vec3 offset;
  uniform float zoom,travel;
  varying mediump vec3 rgb;
  void main(){
   vec3 world=point+offset+key*travel*vec3(0.,.196,.33);
   vec3 pos=basis*world,n=basis*normal;
   float sun=max(0.,dot(n,vec3(-.59,-.64,.52)));
   float sky=max(0.,-n.y);
   float soft=max(0.,dot(n,vec3(.86,-.45,.2)));
   float gloss=clamp(dot(n,vec3(-.344,-.436,.833)),0.,1.);
   float sheen=spec*(132.*pow(gloss,19.)+76.*pow(soft,14.)+51.*pow(sky,8.)+45.*pow(max(0.,1.-abs(n.z)),4.));
   float fall=clamp(.73-world.y*.23-pos.x*.1,0.,1.);
   float light=.51+.46*sun+.184*sky+.118*soft+.121*fall;
   float shadow=mix(1.,clamp((world.z-.85)*2.,0.,1.)*.096+.91,key);
   rgb=(paint*light*shadow+sheen)/255.;
   gl_Position=vec4(pos.x*zoom,-pos.y*zoom,-pos.z*.23,1.);
  }`);
 compile(gl.FRAGMENT_SHADER,`
  precision mediump float;
  varying mediump vec3 rgb;
  void main(){gl_FragColor=vec4(rgb,1.);}
 `);
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Link unavailable');
 gl.useProgram(program);
 gl.enable(gl.DEPTH_TEST);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,mesh.points,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(mesh.ids),gl.STATIC_DRAW);
 for(const [name,count,offset] of [['point',3,0],['normal',3,12],['paint',3,24],['spec',1,36],['key',1,40]]){
  const id=gl.getAttribLocation(program,name);
  gl.enableVertexAttribArray(id);
  gl.vertexAttribPointer(id,count,gl.FLOAT,false,44,offset);
 }
 const uniform=name=>gl.getUniformLocation(program,name);
 const basis=uniform('basis'),zoom=uniform('zoom'),offset=uniform('offset'),travel=uniform('travel');
 return (size,rot,t)=>{
  if(gl.isContextLost())throw Error('Context lost');
  if(surface.width!==size){surface.width=surface.height=size;gl.viewport(0,0,size,size)}
  const {basis:[a,b,c,d,e,f,g,h,i],offset:o,d:width}=view(mesh.type,rot);
  gl.uniformMatrix3fv(basis,false,[a,d,g,b,e,h,c,f,i]);
  gl.uniform1f(zoom,2/width);
  gl.uniform1f(travel,t);
  gl.uniform3fv(offset,o);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.drawElements(gl.TRIANGLES,mesh.ids.length,gl.UNSIGNED_SHORT,0);
  return surface.transferToImageBitmap();
 };
}
let mesh,draw,soft,side;
self.onmessage=async({data:{type,rot,px,still,t}})=>{
 try{
  if(!mesh){
   mesh=model(type);
   try{draw=graphics(mesh)}catch{}
  }
  if(!rot)return postMessage({ready:true});
  let bitmap;
  if(draw){
   try{bitmap=draw(Math.min(still?1500:960,px),rot,t)}catch{draw=null}
  }
  if(!bitmap){
   const n=Math.min(px,still?1280:560);
   if(side!==n){side=n;soft=rasterize(mesh,n)}
   const buffer=new ImageData(soft(rot,t),n,n);
   if(typeof createImageBitmap==='function')bitmap=await createImageBitmap(buffer);
   else return postMessage({buffer,rot});
  }
  postMessage({bitmap,rot},[bitmap]);
 }catch{postMessage({failed:true})}
};
