// 달. 사실은 알이다. 눈꺼풀이 있고, 동공은 열쇠 구멍 모양이다.
import { std, dream, U, SKY, C } from './gfx.js';
import { clamp, lerp, smooth, makeRng, TAU } from './core.js';
import { paint } from './sdf.js';
const THREE = window.THREE;
const { sin, cos, sqrt, asin, atan2, exp, abs, max, min, PI } = Math;
const W = .98; // 눈의 반너비(라디안)

const LID = /* glsl */`uniform float uOpen,uDmg,uScale,uPeel,uLight;uniform sampler2D tMoon;
 const float LW=${W.toFixed(3)};
 vec2 ang(vec3 p){vec3 n=normalize(p);return vec2(atan(n.x,n.z),asin(clamp(n.y,-1.,1.)));}
 float lidLine(float u){float k=u/LW;return -.15+.13*k*k;}
 vec2 lids(float u){float k=clamp(1.-(u*u)/(LW*LW),0.,1.);float l=lidLine(u);return vec2(l+uOpen*.70*pow(k,.62),l-uOpen*.40*pow(k,.8));}`;
const lidLine = u => -.15 + .13 * (u / W) ** 2;
const upper = (u, o) => lidLine(u) + o * .70 * clamp(1 - (u * u) / (W * W)) ** .62;

let TEX = null;
function moonTexture() { // R: 금까지의 거리, G: 분화구 높이, B: 잡티
  if (TEX) return TEX;
  const w = 768, h = 384, d = new Uint8Array(w * h * 4), R = makeRng(4242), S = [], K = [];
  for (let i = 0; i < 90; i++) { const u = R() * 2 - 1, a = R() * TAU, c = sqrt(1 - u * u); S.push([c * cos(a), u, c * sin(a)]); }
  for (let i = 0; i < 64; i++) { let v; do { const u = R() * 2 - 1, a = R() * TAU, c = sqrt(1 - u * u); v = [c * cos(a), u, c * sin(a)]; } while (v[2] > .62 && abs(v[1]) < .55); K.push([...v, lerp(.035, .24, R() ** 2.4), .5 + R() * .5]); }
  for (let j = 0; j < h; j++) {
    const th = (j + .5) / h * PI, y = cos(th), sr = sin(th);
    for (let i = 0; i < w; i++) {
      const a = (i + .5) / w * TAU - PI, x = sin(a) * sr, z = cos(a) * sr; // u=.5가 정면(+Z)
      let f1 = 9, f2 = 9; const jx = x + .035 * sin(y * 23 + z * 17), jy = y + .035 * sin(z * 21 + x * 19), jz = z + .035 * sin(x * 25 + y * 13);
      for (let k = 0; k < 90; k++) { const s = S[k], q = (jx - s[0]) ** 2 + (jy - s[1]) ** 2 + (jz - s[2]) ** 2; if (q < f1) { f2 = f1; f1 = q; } else if (q < f2) f2 = q; }
      let hgt = .5; for (const k of K) { const dt = x * k[0] + y * k[1] + z * k[2]; if (dt < cos(k[3] * 1.7)) continue; const r = Math.acos(min(1, dt)) / k[3]; hgt += k[4] * k[3] * 1.7 * ((r < 1 ? -(1 - r * r) * .62 : 0) + .34 * exp(-(((r - 1) / .20) ** 2))); }
      const q = ((h - 1 - j) * w + i) * 4; d[q] = clamp((sqrt(f2) - sqrt(f1)) * 6) * 255; d[q + 1] = clamp(hgt) * 255; d[q + 2] = R() * 255; d[q + 3] = 255;
    }
  }
  TEX = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); TEX.wrapS = THREE.RepeatWrapping; TEX.magFilter = THREE.LinearFilter; TEX.minFilter = THREE.LinearMipmapLinearFilter; TEX.generateMipmaps = true; TEX.needsUpdate = true; return TEX;
}
const egg = (x, y, z) => { const t = 1 - .10 * max(0, y) - .02 * y * y; return [x * t, y * 1.07, z * t]; };

export class Moon {
  constructor() {
    this.group = new THREE.Group(); this.open = 0; this.dmg = 0; this.R = 1; this.hit = 0;
    this.u = { uOpen: { value: 0 }, uDmg: { value: 0 }, uScale: { value: 1 }, uPeel: { value: 0 }, tMoon: { value: moonTexture() }, uDil: { value: 1 }, uInv: { value: new THREE.Matrix3() }, uLight: { value: .25 }, uAngry: { value: 0 } };
    // 껍데기
    const g = new THREE.SphereGeometry(1, 128, 96); g.rotateY(-PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...egg(p.getX(i), p.getY(i), p.getZ(i))); g.computeVertexNormals(); paint(g, 0xffffff);
    this.shellMat = std({ color: 0xd6ccbf, roughness: .92, side: THREE.DoubleSide }, {
      key: 'moonshell', uniforms: this.u, glow: '#ffd27a', glowK: 1.0, fogK: 1, noBeam: true, fpars: LID,
      fcol: `vec2 A=ang(vObj);vec2 ld=lids(A.x);float inU=step(abs(A.x),LW);if(uOpen>.004&&inU>.5&&A.y<ld.x&&A.y>ld.y)discard;
        vec4 mt=texture2D(tMoon,vec2(A.x/6.28318+.5,A.y/3.14159+.5));
        float ew=1.-smoothstep(.2,1.,(A.x*A.x)/(LW*LW*1.35)+pow((A.y+.02)/.66,2.)); // 눈꺼풀 영역
        diffuseColor.rgb*=mix(.62+.62*(mt.g-.5)*2.+.28,1.,ew*.85)*(.95+.08*mt.b);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.72,.66),ew*.5);
        float ed=min(abs(A.y-ld.x),abs(A.y-ld.y));float crease=smoothstep(.030,.0,ed)*inU;diffuseColor.rgb=mix(diffuseColor.rgb,uOpen>.05?vec3(.70,.32,.30):vec3(.20,.09,.10),crease);
        float fold=smoothstep(.022,.0,abs(A.y-ld.x-.115-.05*uOpen))*smoothstep(LW,LW*.72,abs(A.x));diffuseColor.rgb*=1.-fold*.42;
        float grow=smoothstep(0.,.25,uDmg*1.55-vn(vObj*1.7+3.)*.95-.05);float cr=smoothstep(.15,.02,mt.r*(1.+2.2*(1.-grow)))*grow;float cr2=smoothstep(.55,.0,mt.r)*grow;
        diffuseColor.rgb*=1.-cr2*.35;if(!gl_FrontFacing)diffuseColor.rgb=vec3(1.,.93,.82);`,
      fnor: `{vec2 A2=ang(vObj);float e2=1.-(A2.x*A2.x)/(LW*LW*1.25)-pow((A2.y+.02)/.66,2.);vec2 l2=lids(A2.x);
        float hgt=(texture2D(tMoon,vec2(A2.x/6.28318+.5,A2.y/3.14159+.5)).g-.5)*.16*(1.-smoothstep(0.,.35,e2))+smoothstep(0.,1.,e2)*.075-.03*smoothstep(.05,0.,abs(A2.y-l2.x))*step(abs(A2.x),LW)-.016*smoothstep(.04,0.,abs(A2.y-l2.x-.115-.05*uOpen))*smoothstep(LW,LW*.72,abs(A2.x));
        hgt*=uScale;vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 R1=cross(sy,normal),R2=cross(normal,sx);float det=dot(sx,R1)*(gl_FrontFacing?1.:-1.);vec3 gr=sign(det)*(dFdx(hgt)*R1+dFdy(hgt)*R2);normal=normalize(abs(det)*normal-gr);}`,
      femi: 'totalEmissiveRadiance+=diffuseColor.rgb*uLight+vec3(4.2,2.1,.42)*cr*(1.+.3*sin(uTime*5.+vObj.x*9.))+vec3(1.1,.45,.08)*cr2*.35*uDmg;if(!gl_FrontFacing)totalEmissiveRadiance+=vec3(1.6,.8,.2)*uDmg;',
      vpars: 'uniform float uOpen;', vert: `{vec3 n_=normalize(position);float a_=atan(n_.x,n_.z),b_=asin(clamp(n_.y,-1.,1.));float e_=1.-(a_*a_)/(${(W * W * 1.25).toFixed(3)})-pow((b_+.02)/.66,2.);if(n_.z>0.)transformed*=1.+.075*smoothstep(0.,1.,e_)*(1.-.35*uOpen);}`,
    });
    this.shell = new THREE.Mesh(g, this.shellMat);
    // 눈알: 노른자색 홍채, 열쇠 구멍 동공
    this.ballMat = std({ color: 0xffffff, roughness: .16, vertexColors: false }, {
      key: 'moonball', fclosed: 'cl*=.30;cl+=vec3(1.,.70,.25)*smoothstep(.022,.0,abs(r-ir))*1.5+vec3(1.,.55,.2)*(1.-smoothstep(ir-.03,ir,r))*smoothstep(.55,.95,fib)*.30+vec3(1.,.92,.75)*kh*2.0;', uniforms: this.u, glow: '#ffffff', glowK: 1.4, noBeam: true, fpars: LID + 'uniform float uDil,uAngry;uniform mat3 uInv;varying vec3 vSh;',
      vpars: 'uniform mat3 uInv;varying vec3 vSh;', vend: 'vSh=uInv*(vWPos-(modelMatrix*vec4(0.,0.,0.,1.)).xyz);',
      fcol: `vec3 q=normalize(vObj);float r=acos(clamp(q.z,-1.,1.)),an=atan(q.y,q.x);
        float ir=.46,pu=.17*uDil;vec3 scl=mix(vec3(.93,.89,.84),vec3(.80,.45,.40),smoothstep(.55,1.35,r)*.8);
        float ve=vn(vec3(an*5.,r*3.,2.)*2.);float vein=smoothstep(.045,.0,abs(vn(vec3(an*7.,r*4.5,1.))-.5))*smoothstep(.52,.95,r);scl=mix(scl,vec3(.72,.10,.10),vein*(.55+uAngry*.4));
        float fib=vn(vec3(an*22.,r*7.,uTime*.05))*.6+vn(vec3(an*46.,r*3.,4.))*.4;vec3 iris=mix(vec3(1.,.70,.10),vec3(.93,.30,.02),smoothstep(.16,.46,r+.10*(fib-.5)));iris*=.55+.85*fib;iris=mix(iris,vec3(1.,.86,.36),smoothstep(.27,.18,r)*.7);iris*=1.-smoothstep(.395,.46,r)*.85;
        vec3 col=mix(iris,scl,smoothstep(ir-.008,ir+.012,r));
        vec2 k=vec2(q.x,q.y)/pu*.17;float ky=min(length(k-vec2(0.,.035))-.082,max(abs(k.x)-.030-.055*clamp((-k.y+.02)/.17,0.,1.),max(k.y,-k.y-.150)));
        float kh=smoothstep(.006,-.004,ky);col*=1.-.75*smoothstep(.035,.0,ky)*smoothstep(.3,.8,uDmg);col=mix(col,vec3(.004,.002,.01),kh);
        vec2 Sa=ang(vSh);vec2 lk=lids(Sa.x);float sh=smoothstep(-.02,.24,lk.x-Sa.y);col*=.30+.70*sh;diffuseColor.rgb=col;`,
      femi: 'totalEmissiveRadiance+=diffuseColor.rgb*(uLight*1.0+.06)*(1.-kh)+iris*(1.-smoothstep(ir-.03,ir,r))*(.10+uAngry*.45)*(1.-kh)*(1.-.7*uDmg*smoothstep(.06,.0,ky))+vec3(4.2,2.9,1.3)*kh*smoothstep(.45,1.,uDmg)*(.7+.3*sin(uTime*7.));',
    });
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(.945, 72, 54), this.ballMat);
    // 속눈썹
    const lg = new THREE.CylinderGeometry(.0015, .013, .34, 6, 8, false); lg.translate(0, .17, 0); { const q = lg.attributes.position; for (let i = 0; i < q.count; i++) { const t = q.getY(i) / .34; q.setZ(i, q.getZ(i) + .0); q.setX(i, q.getX(i)); q.setZ(i, q.getZ(i) - t * t * .12); } lg.computeVertexNormals(); }
    this.nL = 31; this.lashes = new THREE.InstancedMesh(paint(lg, 0x140a10), std({ roughness: .6 }, { glow: '#ffffff', key: 'nb', noBeam: true }), this.nL); this.lashes.frustumCulled = false;
    this.group.add(this.shell, this.ball, this.lashes);
    this.look = new THREE.Vector3(0, 0, 1); this._q = new THREE.Quaternion(); this.shake = 0; this.placeLashes();
  }
  scale(R) { this.R = R; this.group.scale.setScalar(R); this.u.uScale.value = R; return this; }
  shadows(v) { this.shell.castShadow = v; this.shell.receiveShadow = false; }
  placeLashes() {
    const m = new THREE.Matrix4(), n = new THREE.Vector3(), t = new THREE.Vector3(), d = new THREE.Vector3(), x = new THREE.Vector3(), z = new THREE.Vector3(), o = this.open;
    for (let i = 0; i < this.nL; i++) {
      const k = (i / (this.nL - 1)) * 2 - 1, u = k * W * .95, v = upper(u, o), cv = cos(v), b = 1.045 * (1 + .03 * (1 - k * k));
      n.set(sin(u) * cv, sin(v), cos(u) * cv); t.set(-sin(u) * sin(v), cv, -cos(u) * sin(v)); const side = new THREE.Vector3(cos(u), 0, -sin(u));
      d.copy(n).multiplyScalar(.62).addScaledVector(t, lerp(-.80, .62, o)).addScaledVector(side, k * .55).normalize();
      z.copy(t).multiplyScalar(-1).addScaledVector(d, t.dot(d)).normalize(); x.crossVectors(d, z).normalize(); z.crossVectors(x, d);
      const s = lerp(.62, 1.05, 1 - k * k) * (i % 2 ? 1 : .8); m.makeBasis(x.multiplyScalar(s), d.clone().multiplyScalar(s), z.multiplyScalar(s)); m.setPosition(n.multiplyScalar(b)); this.lashes.setMatrixAt(i, m);
    }
    this.lashes.instanceMatrix.needsUpdate = true;
  }
  // 눈알이 볼 곳(월드). 껍데기 정면에서 너무 벗어나지 않는다
  lookAt(p, k = 1) { const l = this.group.worldToLocal(p.clone()).normalize(); const a = Math.acos(clamp(l.z, -1, 1)), m = .55; if (a > m) { const s = sin(m) / max(1e-4, sqrt(l.x * l.x + l.y * l.y)); l.set(l.x * s, l.y * s, cos(m)); } this.look.lerp(l, k).normalize(); }
  update(dt) {
    this.u.uOpen.value = this.open; this.u.uDmg.value = this.dmg; this.hit = max(0, this.hit - dt * 6); this.shellMat.userData.u.uHit.value = this.hit * .25; this.ballMat.userData.u.uHit.value = this.hit * .5;
    this.ball.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.look); this.placeLashes();
    this.group.updateMatrixWorld(); const m = this.group.matrixWorld; this.u.uInv.value.setFromMatrix4(m).transpose(); // 회전만 있으므로 전치가 역행렬(배율은 ang에서 정규화)
    this.ball.visible = !this.broken && (this.open > .003 || this.dmg > .5);
  }
  gazeDir(out = new THREE.Vector3()) { return out.copy(this.look).applyQuaternion(this.group.getWorldQuaternion(this._q)).normalize(); }
  // ── 깨지는 순간 ──
  buildShards() {
    if (this.shards) return; const g0 = new THREE.IcosahedronGeometry(1, 16), p = g0.attributes.position, n = p.count, R = makeRng(99), N = 60, S = [];
    for (let i = 0; i < N; i++) { const u = R() * 2 - 1, a = R() * TAU, c = sqrt(1 - u * u); S.push([c * cos(a), u, c * sin(a), R()]); }
    // 삼각형을 가까운 모든 조각에 겹쳐 넣고, 진짜 경계는 셰이더가 오려 낸다
    const cen = [], rnd = [], pos = [], id = []; for (let i = 0; i < n; i += 3) { let cx = 0, cy = 0, cz = 0; for (let k = 0; k < 3; k++) { cx += p.getX(i + k) / 3; cy += p.getY(i + k) / 3; cz += p.getZ(i + k) / 3; } const D = S.map((s, j) => [(cx - s[0]) ** 2 + (cy - s[1]) ** 2 + (cz - s[2]) ** 2, j]).sort((q, w) => q[0] - w[0]), d0 = sqrt(D[0][0]); for (const [d, j] of D) { if (sqrt(d) > d0 + .26) break; const s = S[j]; for (let k = 0; k < 3; k++) { cen.push(...egg(s[0], s[1], s[2])); rnd.push(s[3], (s[3] * 7.13) % 1, (s[3] * 13.7) % 1); pos.push(...egg(p.getX(i + k), p.getY(i + k), p.getZ(i + k))); id.push(j); } } }
    const g = new THREE.BufferGeometry(), at = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', at(pos, 3)); g.setAttribute('normal', at(pos.slice(), 3)); g.setAttribute('cen', at(cen, 3)); g.setAttribute('rnd', at(rnd, 3)); g.setAttribute('sid', at(id, 1)); paint(g, 0xffffff);
    this.uB = { value: 0 }; const rot = `vec3 ax_=normalize(rnd-.5+.001);float an_=uBreak*(1.2+rnd.x*3.5);float c_=cos(an_),s_=sin(an_);`;
    this.shardMat = std({ color: 0xe9e0d4, roughness: .8, side: THREE.DoubleSide }, { key: 'shards', noBeam: true, uniforms: { uBreak: this.uB, tMoon: this.u.tMoon, uSeed: { value: S.map(s => new THREE.Vector3(...egg(s[0], s[1], s[2]))) } }, vpars: 'attribute vec3 cen,rnd;attribute float sid;varying float vSid;uniform float uBreak;', vnor: 'vSid=sid;' + rot + 'objectNormal=normalize(objectNormal);objectNormal=objectNormal*c_+cross(ax_,objectNormal)*s_+ax_*dot(ax_,objectNormal)*(1.-c_);',
      vert: `{vec3 l=transformed-cen;l=l*c_+cross(ax_,l)*s_+ax_*dot(ax_,l)*(1.-c_);vec3 o=normalize(cen);transformed=cen+l+o*(uBreak*(.55+rnd.y*1.3))+vec3(0.,-uBreak*uBreak*.22+uBreak*.12*rnd.z,0.);}`,
      fpars: `uniform sampler2D tMoon;uniform float uBreak;uniform vec3 uSeed[${N}];varying float vSid;`, fcol: `{vec3 w=vObj+.075*(vec3(vn(vObj*6.),vn(vObj*6.+9.),vn(vObj*6.+17.))-.5)+.03*(vec3(vn(vObj*19.),vn(vObj*19.+5.),vn(vObj*19.+11.))-.5);float b=9.;int k=0;for(int i=0;i<${N};i++){vec3 d=w-uSeed[i];float q=dot(d,d);if(q<b){b=q;k=i;}}if(float(k)!=floor(vSid+.5))discard;}
        if(!gl_FrontFacing)diffuseColor.rgb=vec3(1.,.95,.86);else{vec3 n=normalize(vObj);diffuseColor.rgb*=.75+.5*(texture2D(tMoon,vec2(atan(n.x,n.z)/6.28318+.5,asin(n.y)/3.14159+.5)).g-.5)+.18;}`, femi: 'totalEmissiveRadiance+=(gl_FrontFacing?vec3(.05):vec3(1.5,.8,.22)*exp(-uBreak*.8));' });
    this.shards = new THREE.Mesh(g, this.shardMat); this.shards.frustumCulled = false; this.shards.visible = false; this.group.add(this.shards);
    // 노른자 = 아침 해
    this.uY = { value: 0 }; const yg = paint(new THREE.IcosahedronGeometry(.62, 28), 0xffffff);
    this.yolkMat = std({ color: 0xff9a08, roughness: .10 }, { key: 'yolk', noBeam: true, fogK: 0, uniforms: { uSun: this.uY }, sss: '#ff7a10', vpars: 'uniform float uTime,uSun;', vert: '{vec3 n_=normalize(position);float w_=sin(n_.y*5.+uTime*3.1)*.028+sin(n_.x*6.-uTime*2.3)*.022+sin(n_.z*4.+uTime*1.7)*.02;transformed*=1.+w_*(1.-uSun*.7);transformed.y*=1.-.10*(1.-uSun);}', fpars: 'uniform float uSun;', femi: '{float lim_=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.);totalEmissiveRadiance+=mix(vec3(1.25,.42,.02),mix(mix(vec3(1.10,.35,.015),vec3(1.0,.50,.045),smoothstep(-.75,.55,normalize(vNormal).y)),vec3(1.2,.31,.012),lim_),uSun);}', fout: '{vec3 h=normalize(uSunDir-ray_);float sp=pow(max(dot(wN_,normalize(vec3(-.4,.8,.45))),0.),90.);outgoingLight+=vec3(4.,3.6,2.8)*sp*(1.-uSun*.6);}' });
    this.yolk = new THREE.Mesh(yg, this.yolkMat); this.yolk.visible = false; this.yolk.frustumCulled = false; this.group.add(this.yolk);
    const wm = new THREE.ShaderMaterial({ uniforms: Object.assign({ uA: { value: 0 }, uStr: { value: 0 } }, U), transparent: true, depthWrite: false, vertexShader: 'varying vec3 vP,vN;uniform float uTime,uStr;void main(){vec3 n=normalize(position);vec3 p=position*(1.+sin(n.y*4.+uTime*2.)*.04+sin(n.x*5.-uTime*1.6)*.04);float dn=smoothstep(.2,-1.,n.y);p.y-=dn*dn*uStr*(1.+.35*sin(n.x*9.)*cos(n.z*8.));p.xz*=1.-dn*min(uStr*.28,.62);vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 vP,vN;uniform float uA;${SKY}void main(){vec3 d=normalize(vP-cameraPosition),n=normalize(vN);float f=pow(1.-abs(dot(n,d)),2.);float sp=pow(max(dot(reflect(d,n),normalize(vec3(-.3,.8,.4))),0.),60.);vec3 c=mix(vec3(1.,.97,.86),skyGrad(reflect(d,n))*1.3,.45)+sp*4.;gl_FragColor=vec4(c,clamp(.10+f*.85+sp,0.,1.)*uA);}` });
    this.white = new THREE.Mesh(new THREE.IcosahedronGeometry(.88, 24), wm); this.white.visible = false; this.white.frustumCulled = false; this.group.add(this.white);
  }
  // t: 0(멀쩡) → 1(완전히 흩어짐). sun: 노른자가 해가 되는 정도
  breakTo(t, sun = 0, str = 0) {
    this.buildShards(); const on = t > 0; this.broken = on; this.shell.visible = this.lashes.visible = !on; if (on) this.ball.visible = false;
    this.shards.visible = on && t < 1; this.yolk.visible = on; this.uB.value = t * 6; this.uY.value = sun; this.white.visible = on && sun < .98; this.white.material.uniforms.uA.value = (1 - sun) * smooth(0, .03, t); this.white.material.uniforms.uStr.value = str;
  }
}
