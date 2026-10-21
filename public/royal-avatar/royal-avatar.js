import * as THREE from './vendor/three.module.js';

// Normalized coordinates in the source image, measured from its top-left corner.
export const GEMS = [
  [.500,.027,.025,.027,0,'ruby'], [.205,.083,.025,.026,0,'ruby'],
  [.331,.096,.018,.020,0,'ruby'], [.671,.096,.018,.020,0,'ruby'],
  [.792,.081,.025,.026,0,'ruby'], [.164,.160,.019,.020,0,'gold'],
  [.841,.160,.019,.020,0,'gold'], [.499,.118,.035,.043,1,'pink'],
  [.499,.252,.040,.048,1,'pink'], [.254,.252,.030,.062,1,'pink'],
  [.754,.253,.030,.062,1,'pink'], [.221,.315,.025,.044,1,'pink'],
  [.782,.314,.025,.044,1,'pink'], [.254,.405,.014,.020,0,'gold'],
  [.279,.389,.016,.022,0,'pink'], [.313,.372,.021,.025,0,'ruby'],
  [.367,.352,.024,.026,0,'ruby'], [.422,.343,.023,.027,0,'ruby'],
  [.498,.340,.029,.029,0,'blue'], [.578,.344,.025,.028,0,'pink'],
  [.635,.354,.025,.027,0,'ruby'], [.685,.372,.020,.025,0,'ruby'],
  [.722,.389,.016,.023,0,'pink'], [.753,.408,.014,.020,0,'gold'],
  [.363,.280,.015,.017,0,'gold'], [.636,.280,.015,.017,0,'gold'],
];

// Viewer-left and viewer-right. Positions are measured in the accepted artwork.
export const REGIONS = [
  {id:'eye-left',label:'Left eye',kind:'eye',center:[.415,.571],hint:'The left eyelid follows your touch.'},
  {id:'eye-right',label:'Right eye',kind:'eye',center:[.584,.571],hint:'The right eyelid follows your touch.'},
  {id:'hair-left',label:'Left curls',kind:'hair',center:[.25,.69],hint:'A small breeze follows you through the curls.'},
  {id:'hair-right',label:'Right curls',kind:'hair',center:[.76,.69],hint:'A small breeze follows you through the curls.'},
  {id:'brain',label:'Sculpted crown',kind:'brain',center:[.405,.245],hint:'A soft ruby reflection reveals the sculpted detail.'},
  {id:'crown',label:'Gold filigree',kind:'crown',center:[.45,.372],hint:'A warm reflection travels across the gold.'},
  {id:'forehead',label:'Forehead ruby',kind:'forehead',center:[.5,.481],hint:'The pendant catches a delicate crimson glint.'},
  {id:'lips',label:'Crimson lips',kind:'lips',center:[.5,.730],hint:'A soft highlight catches the lacquered finish.'},
  {id:'necklace',label:'Ruby necklace',kind:'necklace',center:[.386,.93],hint:'The nearest beads catch the light.'},
  {id:'face',label:'Portrait light',kind:'face',center:[.5,.66],hint:'A soft light follows the contours of the portrait.'},
  {id:'shoulder',label:'Royal silhouette',kind:'shoulder',center:[.15,.95],hint:'A warm highlight follows the edge of the portrait.'},
];

const vertexShader = `varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

const portraitShader = `
varying vec2 vUv;
uniform sampler2D uOpen,uClosed;
uniform float uTime,uBreeze,uHairWave,uShine,uMotion,uNatural;
uniform vec2 uEyes,uPointer,uWind;
uniform vec4 uHover,uDetails;
uniform vec4 uGems[${GEMS.length}];
uniform float uLights[${GEMS.length}],uHovers[${GEMS.length}];
float ellipse(vec2 p,vec2 c,vec2 r){return 1.-smoothstep(.82,1.,length((p-c)/r));}
float lid(vec2 p,vec2 c,float amount){
  float edge=.619-.098*amount;
  return ellipse(p,c,vec2(.069,.044))*smoothstep(edge-.008,edge+.008,p.y)*smoothstep(0.,.14,amount);
}
void main(){
  vec2 p=vec2(vUv.x,1.-vUv.y);
  vec2 face=(p-vec2(.5,.704))/vec2(.190,.229);
  float outsideFace=smoothstep(.97,1.17,length(face));
  float hair=outsideFace*smoothstep(.448,.482,p.y)*(1.-smoothstep(.885,.91,p.y));
  float tips=smoothstep(.46,.66,p.y);
  float side=p.x<.5?-1.:1.;
  float phase=p.y*15.+side*.8;
  vec2 wind=vec2(sin(uTime*.94+phase)*.006+sin(uTime*1.6+p.y*29.+side)*.0025,
    cos(uTime*.78+p.x*16.)*.0025+sin(uTime*1.3+phase)*.001);
  wind*=mix(.36,1.,tips)*uHairWave;
  float local=exp(-dot((p-uPointer)/.145,(p-uPointer)/.145));
  vec2 touchWind=vec2(sin(uTime*2.1+p.y*22.)*.0065,sin(uTime*1.7+p.x*19.)*.003);
  vec2 comb=-uWind*.014*local*mix(.35,1.,tips);
  vec2 displaced=p+(wind*uBreeze+touchWind*uHairWave*uHover.x*local+comb)*hair*uMotion;
  vec4 color=texture2D(uOpen,vec2(displaced.x,1.-displaced.y));
  float closure=max(lid(p,vec2(.415,.571),uEyes.x),lid(p,vec2(.584,.571),uEyes.y));
  vec4 closed=texture2D(uClosed,vec2(p.x,1.-p.y));
  color.rgb=mix(color.rgb,closed.rgb,closure);
  // A modest material grade softens lacquer-like highlights without smoothing details.
  float skin=(1.-hair)*(1.-smoothstep(.0,.04,.448-p.y));
  float luminance=dot(color.rgb,vec3(.2126,.7152,.0722));
  vec3 clean=mix(vec3(luminance),color.rgb,.94);
  clean*=1.-smoothstep(.48,1.,luminance)*.085*skin;
  color.rgb=mix(color.rgb,clean,uNatural);
  float crown=(1.-smoothstep(.418,.446,p.y))*smoothstep(.02,.12,p.y);
  float gold=smoothstep(.025,.1,color.r-color.b)*smoothstep(.06,.16,color.g);
  float scan=pow(max(0.,1.-abs(p.x+p.y*.35-mod(uTime*.066,1.6)+.2)*20.),3.);
  color.rgb+=vec3(.16,.12,.052)*gold*crown*scan*uShine*uMotion;
  float spot=exp(-dot((p-uPointer)/.082,(p-uPointer)/.082));
  color.rgb+=vec3(.19,.12,.035)*gold*crown*spot*uHover.y;
  float brain=ellipse(p,vec2(.5,.251),vec2(.223,.104));
  float red=smoothstep(.055,.25,color.r-max(color.g,color.b));
  color.rgb+=vec3(.072,.016,.024)*red*brain*local*uHover.z*(.84+.16*sin(uTime*2.)*uMotion);
  color.rgb+=vec3(.07,.048,.035)*spot*uHover.w*(1.-crown)*(1.-hair);
  color.rgb+=vec3(.13,.025,.04)*ellipse(p,vec2(.5,.480),vec2(.025,.040))*uDetails.x;
  color.rgb+=vec3(.065,.018,.025)*ellipse(p,vec2(.5,.730),vec2(.056,.025))*uDetails.y;
  color.rgb+=vec3(.19,.045,.045)*red*spot*uDetails.z;
  color.rgb+=vec3(.10,.065,.033)*spot*uDetails.w;
  if(p.y<.445){
    for(int i=0;i<${GEMS.length};i++){
      float region=ellipse(p,uGems[i].xy,uGems[i].zw);
      color.rgb+=region*uLights[i]*(color.rgb*.32+vec3(.065,.052,.062));
      vec2 q=(p-uGems[i].xy)/uGems[i].zw;
      float facet=pow(max(0.,1.-abs(q.x*.72+q.y*.43-sin(uTime*2.6+float(i))*.70)*7.),3.);
      color.rgb+=vec3(.16,.13,.11)*facet*region*uHovers[i]*uShine;
    }
  }
  color.a=smoothstep(.035,.985,color.a);
  gl_FragColor=color;
  #include <colorspace_fragment>
}`;

const flareShader = `
varying vec2 vUv;uniform vec3 uColor;uniform float uPower;
void main(){
 vec2 p=(vUv-.5)*2.;float r=length(p);
 float halo=exp(-r*r*13.)*.30;
 float cross=exp(-abs(p.x)*135.)*pow(max(0.,1.-abs(p.y)),6.)+exp(-abs(p.y)*135.)*pow(max(0.,1.-abs(p.x)),6.);
 float core=exp(-r*r*380.);
 float a=(halo+cross*.5+core*.8)*uPower;
 gl_FragColor=vec4(mix(uColor,vec3(1.),min(1.,cross+core)),a);
 #include <colorspace_fragment>
}`;

function smooth(x){x=THREE.MathUtils.clamp(x,0,1);return x*x*(3-2*x);}
function blinkCurve(age){
  if(age<0 || age>.36)return 0;
  if(age<.105)return smooth(age/.105);
  if(age<.165)return 1;
  return 1-smooth((age-.165)/.195);
}

/** Mount one independent portrait. Returns animation controls and cleanup. */
export async function mountRoyalAvatar(holder, options={}){
  const interactive=options.interactive!==false;
  const imageBase=new URL(options.assetBase || '.',import.meta.url).href;
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setClearColor(0,0);renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;
  const canvas=renderer.domElement;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label','Animated royal portrait: jeweled brain crown, blinking red eyes, black curls, and red ornamental curls');
  canvas.style.cssText='display:block;width:100%;height:100%;object-fit:contain';
  const loader=new THREE.TextureLoader();
  let open,closed;
  try{
    [open,closed]=options.images ? options.images.map(image=>{const texture=new THREE.Texture(image);texture.needsUpdate=true;return texture;}) : await Promise.all([
      loader.loadAsync(new URL(options.openUrl || 'royal-open.png',imageBase).href),
      loader.loadAsync(new URL(options.closedUrl || 'royal-closed.png',imageBase).href)
    ]);
  }catch(error){renderer.dispose();throw error;}
  for(const t of [open,closed]){t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),8);}
  holder.appendChild(canvas);
  // Use the existing canvas margin for a 5.8% larger portrait without expanding the grid.
  const scene=new THREE.Scene(), camera=new THREE.OrthographicCamera(-1.04,1.04,1.04,-1.04,.1,10);
  camera.position.z=3;
  const group=new THREE.Group();scene.add(group);
  const lights=GEMS.map(()=>0),flights=GEMS.map(()=>0),hoverPowers=GEMS.map(()=>0),clickPowers=GEMS.map(()=>0);
  const pulseAt=GEMS.map(()=>-100),pulseStrength=GEMS.map(()=>0),winkAt=[-100,-100];
  const eyeClosure=[0,0],regionPowers=REGIONS.map(()=>0);
  const uniforms={uOpen:{value:open},uClosed:{value:closed},uTime:{value:0},uEyes:{value:new THREE.Vector2()},uPointer:{value:new THREE.Vector2(.5,.5)},uWind:{value:new THREE.Vector2()},uHairWave:{value:options.hairWave??.85},uNatural:{value:options.look==='dramatic'?0:1},uHover:{value:new THREE.Vector4()},uDetails:{value:new THREE.Vector4()},uMotion:{value:1},uBreeze:{value:1},uShine:{value:1},uGems:{value:GEMS.map(g=>new THREE.Vector4(...g.slice(0,4)))},uLights:{value:lights},uHovers:{value:hoverPowers}};
  const geometry=new THREE.PlaneGeometry(2,2);
  const material=new THREE.ShaderMaterial({vertexShader,fragmentShader:portraitShader,uniforms,transparent:true,depthWrite:false,toneMapped:false});
  const portrait=new THREE.Mesh(geometry,material);group.add(portrait);
  const colors={ruby:0xff6671,pink:0xff7fcc,blue:0x8fbfff,gold:0xffdb8d};
  const jewels=GEMS.map((g,i)=>{
    const flareMaterial=new THREE.ShaderMaterial({vertexShader,fragmentShader:flareShader,uniforms:{uColor:{value:new THREE.Color(colors[g[5]])},uPower:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
    const flare=new THREE.Mesh(geometry,flareMaterial);flare.renderOrder=4;group.add(flare);
    // Pin each glint to its original seated jewel; the crown never sheds copies.
    flare.position.set((g[0]-.5)*2+g[2]*.18,(.5-g[1])*2+g[3]*.18,.045);
    flare.scale.setScalar(Math.max(g[2],g[3])*2.5);
    return {flare,i};
  });
  // Preserve the shaders and original textures. Compile asynchronously where
  // supported, then give the browser a task boundary between texture uploads.
  const yieldToBrowser=()=>new Promise(resolve=>setTimeout(resolve,0));
  try{
    await renderer.compileAsync(scene,camera);
    await yieldToBrowser();
    renderer.initTexture(open);
    await yieldToBrowser();
    renderer.initTexture(closed);
    await yieldToBrowser();
  }catch(error){
    open.dispose();closed.dispose();geometry.dispose();material.dispose();
    jewels.forEach(j=>j.flare.material.dispose());renderer.dispose();canvas.remove();throw error;
  }
  const preference=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=options.paused===true||preference.matches,manualPaused=options.paused===true,visible=true,disposed=false,time=0,previous=performance.now(),blinkAt=-100,nextBlink=3.8,burstAt=options.autoBurst===true?2.5:-100,forcedBlink=null,forcedBurst=null;
  const target=new THREE.Vector2(),pose=new THREE.Vector2();
  const settings={breeze:options.breeze??.55,shine:options.shine??1,hairWave:options.hairWave??.85,look:options.look==='dramatic'?'dramatic':'natural'};
  const windTarget=new THREE.Vector2(),wind=new THREE.Vector2(),windVelocity=new THREE.Vector2();
  const raycaster=new THREE.Raycaster(),ndc=new THREE.Vector2();
  let interaction=null,interactionUV=null,touchUntil=0,touchTimer,pulseTimer;
  let pressed=false,dragId=null,dragRegion=null,dragStart=null,dragDistance=0,lastPointer=null,lastMove=0,gesture='hover';
  const originalTouchAction=holder.style.touchAction,originalCursor=holder.style.cursor;if(interactive)holder.style.touchAction='pan-y';
  const gemRegions=GEMS.map((g,i)=>({id:`gem-${i}`,label:i===18?'Central sapphire':`${g[5]==='gold'?'Golden finial':g[5]==='pink'?'Rose jewel':'Crown ruby'} ${i+1}`,kind:'gem',gemIndex:i,center:g.slice(0,2),hint:'This stone brightens, shimmers and catches a pinpoint of light.'}));
  const regionById=new Map([...REGIONS,...gemRegions].map(r=>[r.id,r]));
  // Read alpha once; transparent holes and the space outside the silhouette are inert.
  let alpha;
  if(interactive)try{
    const mask=document.createElement('canvas');mask.width=open.image.width;mask.height=open.image.height;
    const context=mask.getContext('2d',{willReadFrequently:true});context.drawImage(open.image,0,0);
    alpha=context.getImageData(0,0,mask.width,mask.height).data;
  }catch{/* Cross-origin users can still use geometric hit testing. */}
  function inEllipse(p,x,y,rx,ry){return Math.hypot((p[0]-x)/rx,(p[1]-y)/ry)<=1;}
  function hitRegion(p){
    if(p[0]<0||p[0]>1||p[1]<0||p[1]>1)return null;
    const ix=Math.min(open.image.width-1,Math.floor(p[0]*open.image.width));
    const iy=Math.min(open.image.height-1,Math.floor(p[1]*open.image.height));
    if(alpha && alpha[(iy*open.image.width+ix)*4+3]<80)return null;
    for(let i=0;i<GEMS.length;i++){
      const g=GEMS[i],x=(p[0]-g[0])/g[2],y=(p[1]-g[1])/g[3];
      if((g[4]?Math.abs(x)+Math.abs(y):Math.hypot(x,y))<=1.12)return gemRegions[i];
    }
    if(inEllipse(p,.415,.571,.064,.038))return regionById.get('eye-left');
    if(inEllipse(p,.584,.571,.064,.038))return regionById.get('eye-right');
    if(inEllipse(p,.5,.480,.026,.045))return regionById.get('forehead');
    if(inEllipse(p,.5,.730,.059,.029))return regionById.get('lips');
    const nx=.378+.08*smooth((p[1]-.89)/.13);
    if(p[1]>.821 && (Math.abs(p[0]-nx)<.019 || Math.abs(p[0]-(1-nx))<.019))return regionById.get('necklace');
    if(inEllipse(p,.5,.251,.223,.104) && p[1]<.324)return regionById.get('brain');
    if(p[1]<.448)return regionById.get('crown');
    const face=Math.hypot((p[0]-.5)/.190,(p[1]-.704)/.229);
    if(p[1]<.911 && face>1.04)return regionById.get(p[0]<.5?'hair-left':'hair-right');
    return regionById.get(p[1]>.9?'shoulder':'face');
  }
  function response(dt,instant=false){
    const approach=(value,goal,rate)=>instant?goal:THREE.MathUtils.damp(value,goal,rate,dt);
    for(let i=0;i<GEMS.length;i++)hoverPowers[i]=approach(hoverPowers[i],interaction?.gemIndex===i?1:0,interaction?.gemIndex===i?9:7);
    for(let i=0;i<REGIONS.length;i++)regionPowers[i]=approach(regionPowers[i],interaction?.id===REGIONS[i].id?1:0,8);
    eyeClosure[0]=approach(eyeClosure[0],interaction?.id==='eye-left'?1:0,interaction?.id==='eye-left'?14:10);
    eyeClosure[1]=approach(eyeClosure[1],interaction?.id==='eye-right'?1:0,interaction?.id==='eye-right'?14:10);
    if(interactionUV){
      const p=uniforms.uPointer.value;
      p.x=approach(p.x,interactionUV[0],20);p.y=approach(p.y,interactionUV[1],20);
    }
  }
  function notifyInteraction(){
    const region=interaction;
    options.onInteraction?.(region?{id:region.id,label:region.label,kind:region.kind,gemIndex:region.gemIndex??null,hint:pressed&&region.kind==='hair'?'Drag to guide the breeze; release to let the curls settle.':region.hint}:null);
  }
  function setInteraction(region,p=null){
    const changed=interaction?.id!==region?.id;
    interaction=region;interactionUV=region?(p||region.center):null;
    holder.style.cursor=region?.kind==='hair'?(pressed?'grabbing':'grab'):region?'pointer':originalCursor;
    if(changed){
      holder.dataset.interaction=region?.id||'';
      notifyInteraction();
    }
    if(paused||preference.matches){response(0,true);draw();}
  }
  function pointerPoint(event){
    const r=canvas.getBoundingClientRect();
    ndc.set((event.clientX-r.left)/r.width*2-1,1-(event.clientY-r.top)/r.height*2);
    camera.updateMatrixWorld();group.updateMatrixWorld(true);raycaster.setFromCamera(ndc,camera);
    const hit=raycaster.intersectObject(portrait,false)[0];
    return hit?[hit.uv.x,1-hit.uv.y]:null;
  }
  let resolution=2048,frameCount=0;
  function size(){resolution=holder.clientWidth<420?1024:2048;renderer.setSize(resolution,resolution,false);}
  const resize=new ResizeObserver(()=>{size();draw();});resize.observe(holder);size();
  function onPointer(event){
    if(!event.isPrimary || (pressed && event.pointerId!==dragId))return;
    if(event.pointerType!=='touch'){touchUntil=0;clearTimeout(touchTimer);}
    const p=pointerPoint(event);let region=p?hitRegion(p):null;
    if(p && pressed && dragStart)dragDistance=Math.max(dragDistance,Math.hypot(p[0]-dragStart[0],p[1]-dragStart[1]));
    if(p && !paused && !preference.matches){
      const elapsed=Math.max((event.timeStamp-lastMove)/1000,.016);
      if(lastPointer && (region?.kind==='hair'||dragRegion?.kind==='hair')){
        windTarget.set(THREE.MathUtils.clamp((p[0]-lastPointer[0])/elapsed*.18,-1.2,1.2),THREE.MathUtils.clamp((p[1]-lastPointer[1])/elapsed*.18,-1.2,1.2));
      }
      if(region?.kind!=='hair' && dragRegion?.kind!=='hair')windTarget.set(0,0);
      if(pressed && dragRegion?.kind==='hair'){
        windTarget.x=THREE.MathUtils.clamp(windTarget.x+(p[0]-dragStart[0])*5,-1.2,1.2);
        windTarget.y=THREE.MathUtils.clamp(windTarget.y+(p[1]-dragStart[1])*5,-1.2,1.2);
        region=dragRegion;gesture='comb';
      }
      lastPointer=p;lastMove=event.timeStamp;
    }
    target.set(region?p[0]-.5:0,region?p[1]-.5:0);
    setInteraction(region,p);
  }
  function onLeave(){
    if(pressed)return;
    if(touchUntil>performance.now())return;
    target.set(0,0);windTarget.set(0,0);lastPointer=null;gesture='hover';setInteraction(null);
  }
  function onDown(event){
    if(!event.isPrimary || event.button!==0 || pressed)return;
    onPointer(event);
    if(!interaction)return;
    pressed=true;dragId=event.pointerId;dragRegion=interaction;dragStart=interactionUV?[...interactionUV]:null;dragDistance=0;gesture='press';
    if(dragRegion.kind==='hair'){holder.setPointerCapture(event.pointerId);holder.style.cursor='grabbing';notifyInteraction();}
    if(event.pointerType==='touch'){
      touchUntil=performance.now()+2000;clearTimeout(touchTimer);
      touchTimer=setTimeout(()=>{touchUntil=0;onLeave();},2000);
    }
  }
  function onUp(event){
    if(event.pointerId!==dragId)return;
    const p=pointerPoint(event),released=p?hitRegion(p):null;
    const selected=dragRegion,wasClick=dragDistance<.012 && released?.id===selected?.id;
    pressed=false;dragId=null;dragRegion=null;dragStart=null;windTarget.set(0,0);
    if(holder.hasPointerCapture(event.pointerId))holder.releasePointerCapture(event.pointerId);
    if(wasClick && selected?.kind==='gem')api.pulseGem(selected.gemIndex);
    else if(wasClick && selected?.kind==='face' && !paused)api.wink('left');
    else gesture=dragDistance>=.012?'release':'hover';
    onPointer(event);notifyInteraction();
  }
  function cancelGesture(){
    const id=dragId;
    pressed=false;dragId=null;dragRegion=null;dragStart=null;touchUntil=0;clearTimeout(touchTimer);windTarget.set(0,0);onLeave();
    if(id!=null && holder.hasPointerCapture(id))holder.releasePointerCapture(id);
  }
  function onCancel(event){
    if(event.pointerId!==dragId)return;
    cancelGesture();
  }
  function onDouble(event){
    if(paused)return;
    const p=pointerPoint(event),region=p?hitRegion(p):null;
    if(region && ['gem','crown','brain'].includes(region.kind)){gesture='crown';api.burst();}
    else if(region?.kind==='face')api.blink();
  }
  if(interactive){
    holder.addEventListener('pointermove',onPointer);holder.addEventListener('pointerdown',onDown);
    holder.addEventListener('pointerleave',onLeave);holder.addEventListener('pointercancel',onCancel);
    holder.addEventListener('lostpointercapture',onCancel);window.addEventListener('blur',cancelGesture);
    holder.addEventListener('dblclick',onDouble);window.addEventListener('pointerup',onUp);
  }
  function draw(){
    if(disposed)return;
    const reduced=preference.matches;
    const autoBlink=forcedBlink??(reduced?0:blinkCurve(time-blinkAt));
    uniforms.uTime.value=time;uniforms.uEyes.value.set(Math.max(autoBlink,eyeClosure[0],reduced?0:blinkCurve(time-winkAt[0])),Math.max(autoBlink,eyeClosure[1],reduced?0:blinkCurve(time-winkAt[1])));
    // Apply the fixed mount parameters inside every loop frame, without customer controls.
    uniforms.uBreeze.value=reduced?0:settings.breeze;uniforms.uShine.value=reduced?0:settings.shine;
    uniforms.uHairWave.value=settings.hairWave;uniforms.uNatural.value=settings.look==='natural'?1:0;uniforms.uWind.value.copy(wind);
    uniforms.uMotion.value=reduced?0:1;
    const power=id=>regionPowers[REGIONS.findIndex(r=>r.id===id)];
    uniforms.uHover.value.set(Math.max(power('hair-left'),power('hair-right')),power('crown'),power('brain'),power('face'));
    uniforms.uDetails.value.set(power('forehead'),power('lips'),power('necklace'),power('shoulder'));
    const age=forcedBurst??(time-burstAt);
    jewels.forEach(({flare,i})=>{
      const active=!reduced && age>=0 && age<9;
      const charge=active?smooth((age-i*.13)/1.05):0;
      const fade=active?1-smooth((age-7.2)/1.5):0;
      const pulse=.94+.06*Math.sin(age*1.2-i*.35);
      const hoverPulse=reduced?1:.63+.37*Math.pow(Math.sin(time*3.7+i*.57),2);
      const clickAge=time-pulseAt[i];
      clickPowers[i]=clickAge<0?0:pulseStrength[i]*smooth(clickAge/.065)*Math.exp(-clickAge*3.4);
      lights[i]=((reduced?0:.045+.025*Math.sin(time*.72-i*.7)+charge*fade*pulse*.35)+hoverPowers[i]*hoverPulse*.85+clickPowers[i]*.62)*settings.shine;
      const sparkle=reduced?.28:.18+.65*Math.pow(Math.max(0,Math.sin(time*2.1+i*1.9)),8.);
      flare.material.uniforms.uPower.value=lights[i]*sparkle+(hoverPowers[i]*.13+clickPowers[i]*.16)*settings.shine;
    });
    group.rotation.y=reduced?0:pose.x*.035;group.rotation.x=reduced?0:pose.y*.018;
    renderer.render(scene,camera);frameCount++;
  }
  function tick(now){
    // Stop before advancing the clock even if a browser delays the media event.
    if(preference.matches){onPreference();return;}
    const dt=Math.min((now-previous)/1000,.05);previous=now;time+=dt;
    if(!pressed && now-lastMove>80)windTarget.set(0,0);
    // Damped spring: retain direction and momentum through interrupted hair gestures.
    for(const axis of ['x','y']){
      windVelocity[axis]+=(90*(windTarget[axis]-wind[axis])-17*windVelocity[axis])*dt;
      wind[axis]=THREE.MathUtils.clamp(wind[axis]+windVelocity[axis]*dt,-1.4,1.4);
    }
    if(interaction?.kind==='eye')nextBlink=Math.max(nextBlink,time+2.2);
    else if(time>nextBlink){blinkAt=time;nextBlink=time+4.1+Math.random()*1.4;}
    if(options.autoBurst===true && time-burstAt>23)burstAt=time;
    pose.x=THREE.MathUtils.damp(pose.x,target.x,4,dt);pose.y=THREE.MathUtils.damp(pose.y,target.y,4,dt);
    response(dt);
    draw();
  }
  function updateLoop(){renderer.setAnimationLoop(!paused && !preference.matches && visible && !document.hidden?tick:null);previous=performance.now();}
  function onVisibility(){if(document.hidden)cancelGesture();updateLoop();}
  document.addEventListener('visibilitychange',onVisibility);
  const intersection=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;updateLoop();});intersection.observe(holder);
  function onPreference(){
    paused=manualPaused||preference.matches;forcedBlink=null;forcedBurst=null;blinkAt=-100;burstAt=-100;winkAt.fill(-100);nextBlink=time+4;
    pulseAt.fill(-100);pulseStrength.fill(0);clickPowers.fill(0);clearTimeout(pulseTimer);cancelGesture();
    wind.set(0,0);windTarget.set(0,0);windVelocity.set(0,0);response(0,true);draw();updateLoop();options.onPauseChange?.(paused);
  }
  preference.onchange=onPreference;
  draw();updateLoop();
  const api={
    play(){manualPaused=false;paused=preference.matches;updateLoop();options.onPauseChange?.(paused);},
    pause(){manualPaused=true;paused=true;updateLoop();options.onPauseChange?.(paused);},
    blink(){if(!interactive||preference.matches)return false;forcedBlink=null;blinkAt=time;if(paused)api.play();return true;},
    wink(side='left'){
      if(!interactive||preference.matches)return false;
      const index=side==='right'?1:0;forcedBlink=null;winkAt[1-index]=-100;winkAt[index]=time;nextBlink=time+3;gesture='wink';
      if(paused)api.play();return true;
    },
    burst(){if(!interactive||preference.matches)return false;forcedBurst=null;burstAt=time;if(paused)api.play();return true;},
    pulseGem(index){
      if(!interactive||!Number.isInteger(index)||index<0||index>=GEMS.length)return false;
      gesture='jewel';clearTimeout(pulseTimer);
      GEMS.forEach((g,i)=>{
        const distance=Math.hypot(g[0]-GEMS[index][0],g[1]-GEMS[index][1]);
        if(i===index || (!paused && distance<.105)){
          pulseAt[i]=time+(i===index?(paused?-.08:-.015):distance*1.7);
          pulseStrength[i]=i===index?1:.35*(1-distance/.105);
        }
      });
      if(paused){pulseTimer=setTimeout(()=>{pulseStrength.fill(0);clickPowers.fill(0);draw();},500);draw();}
      return true;
    },
    setBreeze(value){settings.breeze=THREE.MathUtils.clamp(Number(value)||0,0,1.5);draw();},
    setShine(value){settings.shine=THREE.MathUtils.clamp(Number(value)||0,0,1.5);draw();},
    setHairWave(value){settings.hairWave=THREE.MathUtils.clamp(Number(value)||0,0,1.5);draw();},
    setLook(value){if(value!=='natural'&&value!=='dramatic')return false;settings.look=value;draw();return true;},
    setBlink(value){forcedBlink=value==null?null:THREE.MathUtils.clamp(Number(value)||0,0,1);draw();},
    seek(seconds){
      api.pause();time=Math.max(0,Number(seconds)||0);blinkAt=-100;nextBlink=time+4;
      winkAt.fill(-100);pulseAt.fill(-100);pulseStrength.fill(0);clickPowers.fill(0);clearTimeout(pulseTimer);
      wind.set(0,0);windTarget.set(0,0);windVelocity.set(0,0);draw();
    },
    setBurstAge(seconds){forcedBurst=seconds==null?null:Number(seconds);draw();},
    focusRegion(id){
      if(!interactive)return false;
      const region=regionById.get(id);
      if(!region)return false;
      touchUntil=0;clearTimeout(touchTimer);target.set(0,0);setInteraction(region,region.center);return true;
    },
    clearFocus(){touchUntil=0;clearTimeout(touchTimer);target.set(0,0);setInteraction(null);},
    projectPoint(u,v){
      camera.updateMatrixWorld();group.updateMatrixWorld(true);
      const point=portrait.localToWorld(new THREE.Vector3((u-.5)*2,(.5-v)*2,0)).project(camera),r=canvas.getBoundingClientRect();
      return {x:r.left+(point.x+1)*r.width/2,y:r.top+(1-point.y)*r.height/2};
    },
    exportPNG(pixels=2048){
      const n=Math.min(4096,Math.max(256,Math.round(Number(pixels)||2048)));
      renderer.setSize(n,n,false);draw();const data=canvas.toDataURL('image/png');renderer.setSize(resolution,resolution,false);draw();return data;
    },
    inspect(){return {interactive,paused,time,blink:Math.max(uniforms.uEyes.value.x,uniforms.uEyes.value.y),eyeClosure:uniforms.uEyes.value.toArray(),winkClosure:winkAt.map(at=>preference.matches?0:blinkCurve(time-at)),interaction:interaction?{id:interaction.id,label:interaction.label,kind:interaction.kind,gemIndex:interaction.gemIndex??null}:null,interactionUV:interactionUV?[...interactionUV]:null,hoverPowers:[...hoverPowers],clickPowers:[...clickPowers],pressed,gesture,wind:wind.toArray(),hairWave:settings.hairWave,look:settings.look,burstAge:forcedBurst??time-burstAt,regionPowers:Object.fromEntries(REGIONS.map((r,i)=>[r.id,regionPowers[i]])),breeze:uniforms.uBreeze.value,shine:uniforms.uShine.value,gemCount:GEMS.length,lights:[...lights],flights:[...flights],frameCount,renderResolution:[canvas.width,canvas.height],sourceResolution:[open.image.width,open.image.height],reducedMotion:preference.matches};},
    dispose(){
      if(disposed)return;disposed=true;renderer.setAnimationLoop(null);resize.disconnect();intersection.disconnect();
      preference.onchange=null;document.removeEventListener('visibilitychange',onVisibility);
      clearTimeout(touchTimer);clearTimeout(pulseTimer);holder.style.touchAction=originalTouchAction;holder.style.cursor=originalCursor;
      if(dragId!=null && holder.hasPointerCapture(dragId))holder.releasePointerCapture(dragId);
      holder.removeEventListener('pointermove',onPointer);holder.removeEventListener('pointerdown',onDown);
      holder.removeEventListener('pointerleave',onLeave);holder.removeEventListener('pointercancel',onCancel);
      holder.removeEventListener('lostpointercapture',onCancel);window.removeEventListener('blur',cancelGesture);
      holder.removeEventListener('dblclick',onDouble);window.removeEventListener('pointerup',onUp);
      open.dispose();closed.dispose();geometry.dispose();material.dispose();
      jewels.forEach(j=>j.flare.material.dispose());renderer.dispose();canvas.remove();
    },
  };
  return api;
}
