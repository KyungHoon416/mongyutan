// 화면: 공유 유니폼, 하늘, 꿈 재질, 블룸과 눈꺼풀이 있는 후처리.
const THREE = window.THREE;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const C = h => new THREE.Color(h);

export const U = { // 모든 재질이 함께 보는 값
  uTime: { value: 0 }, uClosed: { value: 0 }, uNight: { value: 0 }, uStars: { value: 0 }, uCirrus: { value: .5 },
  uSkyTop: { value: C('#1b7f8c') }, uSkyMid: { value: C('#7cc4b8') }, uSkyHor: { value: C('#ffb08a') }, uSkyBot: { value: C('#d97a63') },
  uNightTop: { value: C('#050a2c') }, uNightHor: { value: C('#26336f') },
  uSunDir: { value: V3(.6, .4, .5).normalize() }, uSunCol: { value: C('#ffd9a0') }, uSunK: { value: 1 }, uBlackSun: { value: 0 },
  uFog: { value: new THREE.Vector4(.006, 1.6, 0, 1) },
  uBeamO: { value: V3() }, uBeamD: { value: V3(1, 0, 0) }, uBeamK: { value: 0 },
};

export const NOISE = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}`;

export const SKY = /* glsl */`
uniform float uTime,uClosed,uNight,uStars,uCirrus,uSunK,uBlackSun,uBeamK;
uniform vec3 uSkyTop,uSkyMid,uSkyHor,uSkyBot,uNightTop,uNightHor,uSunDir,uSunCol,uBeamO,uBeamD;uniform vec4 uFog;
${NOISE}
vec3 skyGrad(vec3 d){
 float y=d.y;
 vec3 c=y>0.?mix(mix(uSkyHor,uSkyMid,smoothstep(0.,.34,y)),uSkyTop,smoothstep(.2,.95,y)):mix(uSkyHor,uSkyBot,smoothstep(0.,-.35,y));
 float s=max(dot(d,uSunDir),0.);
 c+=uSunCol*uSunK*(pow(s,5.)*.06+pow(s,30.)*.14);
 return mix(c,mix(uNightHor,uNightTop,smoothstep(0.,.55,abs(y))),uNight);
}
// 어둠을 비추는 등대: 빛기둥 안쪽은 밤이다
float inBeam(vec3 p){vec3 r=p-uBeamO;float t=dot(r,uBeamD);float w=1.2+t*.115;return uBeamK*smoothstep(w,w*.93,length(r-uBeamD*t))*step(0.,t)*smoothstep(320.,220.,t);}
float star(vec3 d,float dens){vec3 p=d*dens,i=floor(p),f=fract(p)-.5;float h=h13(i);vec3 o=(vec3(h13(i+7.1),h13(i+3.7),h13(i+9.3))-.5)*.6;float r=length(f-o);
 return step(.86,h)*smoothstep(.13*(h-.8)*5.,0.,r)*(.6+.4*sin(uTime*(1.+h*5.)+h*80.));}`;

let matId = 0;
// 표준 재질에 꿈의 규칙(하늘색 안개, 감은 눈, 밤의 빛줄기)을 심는다.
export function dream(mat, o = {}) {
  const u = mat.userData.u = Object.assign({
    uGlowC: { value: C(o.glow ?? '#3f8f9a') }, uGlowK: { value: o.glowK ?? 1 }, uFogK: { value: o.fogK ?? 1 },
    uSSS: { value: C(o.sss ?? 0) }, uHit: { value: 0 }, uAlpha: { value: 1 }, uEmi: { value: o.emi ?? 1 },
  }, o.uniforms);
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, u);
    sh.vertexShader = `varying vec3 vWPos,vObj;attribute float emi;varying float vEmi;\n${o.vpars || ''}\n` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vnor || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvEmi=emi;vObj=position;\n${o.vert || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp_=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        wp_=instanceMatrix*wp_;
        #endif
        vWPos=(modelMatrix*wp_).xyz;\n${o.vend || ''}`);
    sh.fragmentShader = `varying vec3 vWPos,vObj;varying float vEmi;uniform vec3 uGlowC,uSSS;uniform float uGlowK,uFogK,uHit,uAlpha,uEmi;\n${SKY}\n${o.fpars || ''}\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.fcol || ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.frough || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.fnor || ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vEmi*uEmi;\n${o.femi || ''}`)
      .replace('#include <opaque_fragment>', `
        vec3 wN_=inverseTransformDirection(normal,viewMatrix),ray_=vWPos-cameraPosition;float dist_=length(ray_);ray_/=dist_;
        #if NUM_DIR_LIGHTS > 0
        {float nl=dot(wN_,uSunDir);outgoingLight+=uSSS*diffuseColor.rgb*directionalLights[0].color*(max(0.,(nl+.7)/1.7)-max(nl,0.)*.6)*.32;
         float rim=pow(1.-max(dot(wN_,-ray_),0.),3.);outgoingLight+=diffuseColor.rgb*skyGrad(reflect(ray_,wN_))*rim*.35;}
        #endif
        ${o.fout || ''}
        outgoingLight=mix(outgoingLight,vec3(2.2,1.9,1.5),uHit*.75);
        ${o.noBeam ? '' : `float nb_=max(inBeam(vWPos),uNight*.92);outgoingLight=mix(outgoingLight,(outgoingLight*vec3(.10,.15,.34)+diffuseColor.rgb*vec3(.012,.018,.05))+totalEmissiveRadiance*.8,nb_);`}
        float fog_=(1.-exp(-pow(dist_*uFog.x*uFogK,uFog.y)))*uFog.w;
        outgoingLight=mix(outgoingLight,skyGrad(ray_),clamp(fog_,0.,1.));
        if(uClosed>.001){
          float fr=1.-abs(dot(wN_,ray_));float ln=smoothstep(.45,.95,fr);
          float ct=abs(fract(vWPos.y*1.6-uTime*.12)-.5)*2.;float fw=fwidth(vWPos.y*1.6)*2.2+.02;ln=max(ln*ln,smoothstep(1.-fw*1.6,1.,ct)*.55*smoothstep(90.,10.,dist_));
          vec3 cl=uGlowC*uGlowK*(ln*1.25+.035)*exp(-dist_*.012);${o.fclosed || ''}
          outgoingLight=mix(outgoingLight,cl+vec3(.018,.004,.008),uClosed);
        }
        diffuseColor.a*=uAlpha;
        #include <opaque_fragment>`);
  };
  const key = 'dream' + (o.key ?? (o.vert || o.fcol || o.fout || o.femi || o.fnor || o.vpars || o.fpars || o.vend || o.vnor || o.frough || o.fclosed ? 'x' + matId++ : (o.noBeam ? 'nb' : 'plain')));
  mat.customProgramCacheKey = () => key;
  return mat;
}
export const std = (p = {}, o = {}) => dream(new THREE.MeshStandardMaterial(Object.assign({ roughness: .82, metalness: 0, vertexColors: true }, p)), o);

export const skyUniforms = { uSkyK: { value: 1 } };
export function makeSky() {
  const m = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U, skyUniforms), depthTest: true, depthWrite: false, side: THREE.BackSide, // 가려진 하늘은 그리지 않도록 맨 나중에, 가장 먼 깊이로 그린다
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=vec4(p.xy,p.w*.9999995,p.w);}',
    fragmentShader: `varying vec3 vD;${SKY}
    vec3 phos(vec3 d){ // 눈을 감으면 보이는 무늬
      vec3 v=mat3(viewMatrix)*d;vec2 p=v.xy/max(-v.z,.05);p+=.12*vec2(sin(uTime*.7+p.y*2.),cos(uTime*.6+p.x*2.));
      float r=length(p)+.02,a=atan(p.y,p.x),l=log(r);
      float w=sin(l*13.-uTime*2.2+sin(a*3.+uTime*.4)*.8)*sin(a*9.+l*5.+uTime*.5);
      float g=smoothstep(.35,1.,w)*smoothstep(0.,.35,r)*smoothstep(2.4,.5,r);
      float cl=fbm(vec3(p*1.6,uTime*.18));
      return vec3(.020,.004,.007)*(.5+cl)+vec3(.034,.006,.018)*smoothstep(.45,.8,cl)+mix(vec3(.02,.12,.14),vec3(.17,.04,.13),fract(a*1.43+l))*g*.42;}
    void main(){vec3 d=normalize(vD),c=skyGrad(d);
      float s=dot(d,uSunDir);
      if(uCirrus>0.){float y=max(d.y,.02);vec2 q=d.xz/(y+.22);float n=fbm(vec3(q*vec2(1.1,2.6)+vec2(uTime*.006,0.),1.));float k=smoothstep(.52,.86,n+.12*fbm(vec3(q*7.,3.)))*smoothstep(.03,.3,d.y)*uCirrus*(1.-uNight);
        c=mix(c,mix(uSkyHor*1.12,vec3(1.),.35)+uSunCol*uSunK*pow(max(s,0.),4.)*.25,k*.62);}
      float disc=smoothstep(.99835,.99850,s);
      vec3 sun=mix(uSunCol,vec3(1.,.96,.86),.6)*uSunK*2.3*disc;
      if(uBlackSun>0.){float r=acos(clamp(s,-1.,1.));vec3 e=normalize(cross(uSunDir,vec3(0.,1.,.01))),f=cross(e,uSunDir);float an=atan(dot(d,f),dot(d,e));
        float ray=.55+.45*vn(vec3(cos(an)*3.,sin(an)*3.,uTime*.15))+.35*sin(an*23.+sin(an*7.)*2.)*.3;
        float cor=exp(-max(r-.085,0.)*(15.+8.*ray))*ray;c+=vec3(1.25,1.1,.75)*cor*uBlackSun*step(.085,r);c=mix(c,vec3(.004,.002,.006),smoothstep(.0868,.0852,r)*uBlackSun);sun*=1.-uBlackSun;}
      c+=sun*(1.-uNight);
      float st=max(uStars,uNight);
      if(st>0.){float m=star(d,70.)*1.3+star(d.zxy,130.)*.8;float mw=smoothstep(.35,.75,fbm(d*3.2+4.))*smoothstep(.5,0.,abs(dot(d,normalize(vec3(.4,.55,-.7)))));c+=st*(m*vec3(1.,.95,.85)*(1.+mw)+mw*vec3(.05,.045,.11)*(.6+vn(d*22.)))*smoothstep(-.12,.12,d.y+.25);}
      c=mix(c,phos(d),uClosed);
      gl_FragColor=vec4(c,1.);}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), m);
  mesh.frustumCulled = false; mesh.renderOrder = 1000; return mesh;
}

export function makeGfx(canvas, { msaa = 4, keep = false } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: keep });
  r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false;
  const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
  const rt = new THREE.WebGLRenderTarget(4, 4, { ...HF, samples: msaa });
  const mips = [0, 1, 2, 3, 4].map(() => new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: false }));
  const ups = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: false }));
  const prev = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const qs = new THREE.Scene(), qc = new THREE.Camera(), qm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); qm.frustumCulled = false; qs.add(qm);
  const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: 'varying vec2 v;' + fragmentShader, depthTest: false, depthWrite: false });
  const down = pass({ t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0 } }, `uniform sampler2D t;uniform vec2 px;uniform float k;
    vec3 s(vec2 o){vec3 c=min(texture2D(t,v+o*px).rgb,vec3(24.));if(k>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.85,2.2,l)*.9+.035;}return c;}
    void main(){gl_FragColor=vec4((s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.25,1.);}`);
  const up = pass({ t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, w: { value: 1 } }, `uniform sampler2D t,b;uniform vec2 px;uniform float w;
    void main(){vec3 c=texture2D(t,v).rgb*4.;c+=(texture2D(t,v+px*vec2(1.,0.)).rgb+texture2D(t,v-px*vec2(1.,0.)).rgb+texture2D(t,v+px*vec2(0.,1.)).rgb+texture2D(t,v-px*vec2(0.,1.)).rgb)*2.;
    c+=texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+px*vec2(1.,-1.)).rgb+texture2D(t,v+px*vec2(-1.,1.)).rgb;gl_FragColor=vec4(texture2D(b,v).rgb+c/16.*w,1.);}`);
  const P = {
    tA: { value: rt.texture }, tB: { value: ups[0].texture }, tPrev: { value: prev.texture }, uAsp: { value: 1.78 }, uT: { value: 0 }, uExp: { value: 1 }, uBloom: { value: .55 },
    uLid: { value: 0 }, uMelt: { value: 0 }, uWarp: { value: 0 }, uCA: { value: .006 }, uVig: { value: .62 }, uGrain: { value: .035 }, uSat: { value: 1.08 }, uCon: { value: 1.06 },
    uLift: { value: V3() }, uGain: { value: V3(1, 1, 1) }, uFade: { value: 0 }, uFadeC: { value: C(0) }, uHurt: { value: 0 }, uHurtC: { value: C('#2a0a3a') }, uClosed2: { value: 0 }, uFlash: { value: 0 }, uBar: { value: 0 },
  };
  const comp = pass(P, /* glsl */`uniform sampler2D tA,tB,tPrev;uniform float uAsp,uT,uExp,uBloom,uLid,uMelt,uWarp,uCA,uVig,uGrain,uSat,uCon,uFade,uHurt,uClosed2,uFlash,uBar;uniform vec3 uLift,uGain,uFadeC,uHurtC;
    float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    vec3 film(vec3 x){x=max(x,0.);vec3 a=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);float l=dot(x,vec3(.2126,.7152,.0722)),m=(l*(2.51*l+.03))/(l*(2.43*l+.59)+.14);vec3 h=x*(m/max(l,1e-4));return clamp(mix(a,h/(1.+max(max(h.r,max(h.g,h.b))-1.,0.)),.35),0.,1.);}
    vec3 look(vec2 uv){
      vec2 q=(uv-.5)*vec2(uAsp,1.);float r2=dot(q,q);
      uv+=uWarp*vec2(sin(uv.y*7.+uT*1.9)+sin(uv.y*13.-uT*1.1)*.4,cos(uv.x*6.+uT*1.5))*.012;
      vec2 o=(uv-.5)*r2*(uCA+uWarp*.03);
      vec3 c=vec3(texture2D(tA,uv+o).r,texture2D(tA,uv).g,texture2D(tA,uv-o).b);
      c+=texture2D(tB,uv).rgb*uBloom;
      c*=uExp;c=film(c);
      c=pow(c,vec3(1./2.2));
      float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,uSat);c=(c-.5)*uCon+.5;c=c*uGain+uLift*(1.-c);
      c*=1.-uVig*.42*smoothstep(.28,1.15,r2);
      c=mix(c,c*uHurtC*2.+uHurtC*.35,uHurt*smoothstep(.12,.75,r2));
      return c;}
    float drip(float x){float s=0.;for(int i=0;i<4;i++){float f=5.+float(i)*6.3;float c=x*f+float(i)*3.7,k=floor(c),t=fract(c)-.5;float h=hh(vec2(k,float(i)*17.));float w=.2+.22*hh(vec2(k,3.+float(i)));s=max(s,h*sqrt(max(0.,1.-t*t/(w*w)))*(1.-float(i)*.14));}return s;}
    void main(){vec2 uv=v;vec3 c;
      if(uMelt>0.&&uMelt<1.){ // 새 꿈이 촛농처럼 흘러내려 헌 꿈을 덮는다
        float x=v.x*uAsp,e=.004;float a=uMelt*uMelt*(3.-2.*uMelt);
        float b0=1.02-a*1.35-drip(x)*sin(a*3.1416)*.34-drip(x)*a*.25,b1=1.02-a*1.35-drip(x+e)*sin(a*3.1416)*.34-drip(x+e)*a*.25;
        float d=v.y-b0;float sl=(b1-b0)/e;float w=.035;
        if(d>0.){float g=smoothstep(w,0.,d);vec2 n=normalize(vec2(sl*.35,1.));c=look(clamp(uv+n*g*g*.05,0.,1.));c+=(pow(max(0.,1.-abs(d-w*.45)/(w*.3)),2.)*.35+g*.06)*vec3(1.,.95,.88);c*=1.-smoothstep(.006,0.,d)*.55;}
        else{c=texture2D(tPrev,uv).rgb;c*=1.-smoothstep(-.05,0.,d)*.45;}
      }else c=look(uv);
      c+=(hh(gl_FragCoord.xy+fract(uT)*917.)-.5)*uGrain*(1.2-dot(c,vec3(.33)));
      if(uLid>.001){float x=(v.x-.5)*2.*.72;float h=mix(1.35,-.03,uLid)*sqrt(max(1.-x*x,0.));float y=v.y-.46;float m=smoothstep(h+.02,h-.10,y)*smoothstep(-h*.8-.02,-h*.8+.08,y);
        vec3 sk=mix(vec3(.05,.014,.016),vec3(.10,.03,.028),smoothstep(.0,.8,abs(y)));c=mix(sk*(.8+.2*hh(floor(gl_FragCoord.xy/3.))),c,m);}
      c=mix(c,vec3(1.,.97,.9),uFlash);
      c=mix(c,uFadeC,uFade);
      if(uBar>0.)c*=step(uBar,v.y)*step(uBar,1.-v.y);
      gl_FragColor=vec4(c,1.);}`);
  const copyM = pass({ t: { value: rt.texture } }, 'uniform sampler2D t;void main(){gl_FragColor=texture2D(t,v);}');
  const blit = (m, target) => { qm.material = m; r.setRenderTarget(target); r.render(qs, qc); };
  let W = 0, H = 0;
  const api = {
    r, P, rt, stats: { calls: 0, tris: 0 },
    size(w, h, css) { W = w; H = h; r.setPixelRatio(1); r.setSize(w, h, false); if (css) { canvas.style.width = '100%'; canvas.style.height = '100%'; } rt.setSize(w, h); prev.setSize(w, h); P.uAsp.value = w / h; let a = w, b = h; mips.forEach((m, i) => { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); m.setSize(a, b); if (i < 4) ups[i].setSize(a, b); }); },
    tools: { pass, blit, down }, only(w, h) { r.setPixelRatio(1); r.setSize(w, h, false); canvas.style.width = canvas.style.height = '100%'; for (const t of [rt, prev, ...mips, ...ups]) t.setSize(4, 4); W = H = 4; }, // VR은 제 화면을 따로 쓴다
    get w() { return W; }, get h() { return H; },
    // 지금 화면을 '헌 꿈'으로 저장해 둔다 (장면 전환용)
    snap() { const m = P.uMelt.value, l = P.uLid.value; P.uMelt.value = 0; P.tPrev.value = mips[0].texture; blit(comp, prev); r.setRenderTarget(null); P.tPrev.value = prev.texture; P.uMelt.value = m; P.uLid.value = l; },
    scene(scene, cam, scene2, cam2) {
      r.setRenderTarget(rt); r.clear(); r.render(scene, cam);
      if (scene2) { r.clearDepth(); const s = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.render(scene2, cam2); r.shadowMap.autoUpdate = s; }
    },
    post(src) {
      P.uT.value = U.uTime.value; P.uClosed2.value = U.uClosed.value; P.tA.value = src.texture;
      mips.forEach((m, i) => { down.uniforms.t.value = src.texture; down.uniforms.px.value.set(1 / src.width, 1 / src.height); down.uniforms.k.value = i === 0 ? 1 : 0; blit(down, m); src = m; });
      let low = mips[4]; for (let i = 3; i >= 0; i--) { up.uniforms.t.value = low.texture; up.uniforms.b.value = mips[i].texture; up.uniforms.px.value.set(1 / low.width, 1 / low.height); up.uniforms.w.value = 1.05; blit(up, ups[i]); low = ups[i]; }
      blit(comp, null);
    },
    render(scene, cam, scene2, cam2) { r.info.reset(); api.scene(scene, cam, scene2, cam2); api.stats.calls = r.info.render.calls; api.stats.tris = r.info.render.triangles; api.post(rt); },
    // 촬영용: 한 프레임을 여러 순간으로 나눠 그려 더한다 (모션 블러 + 계단 현상 제거)
    accum(k, n, scene, cam, scene2, cam2) {
      if (!api.acc || api.acc.width !== W) { api.acc = new THREE.WebGLRenderTarget(W, H, { ...HF, depthBuffer: false }); api.accM = pass({ t: { value: rt.texture }, w: { value: 1 } }, 'uniform sampler2D t;uniform float w;void main(){gl_FragColor=vec4(min(texture2D(t,v).rgb,vec3(14.))*w,1.);}'); api.accM.blending = THREE.CustomBlending; api.accM.blendSrc = THREE.OneFactor; api.accM.blendDst = THREE.OneFactor; }
      const J = [[.125, .375], [-.375, .125], [.375, -.125], [-.125, -.375], [0, 0], [.25, .25]][k % 6]; for (const c of [cam, cam2]) if (c) { c.setViewOffset(W, H, J[0], J[1], W, H); c.updateProjectionMatrix(); }
      api.scene(scene, cam, scene2, cam2); if (k === 0) { r.setRenderTarget(api.acc); r.setClearColor(0, 1); r.clear(); } api.accM.uniforms.w.value = 1 / n; blit(api.accM, api.acc); for (const c of [cam, cam2]) if (c) c.clearViewOffset(); if (k === n - 1) api.post(api.acc);
    },
  };
  return api;
}
