import { BED_EXTENT } from './ecology/range.js'
import { specimenFragment } from './models/material.js'
import { probeJoints } from './models/radiodonts.js'
import { FIRST_TENTACLE } from './ecology/tentacles.js'
import { attentionPose, axialWave, appendageStroke } from './models/swimming.js'
import * as T from 'three'
import { randomSource } from './geometry.js'

const bedFade = `${(BED_EXTENT - 5).toFixed(1)},${(BED_EXTENT - 0.1).toFixed(1)}`

export function noiseMap() {
  const rng = randomSource(352)
  const data = Uint8Array.from({ length: 256 * 256 }, () => rng() * 256)
  const tex = new T.DataTexture(data, 256, 256, T.RedFormat)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipMapLinearFilter
  tex.needsUpdate = true
  return tex
}

export function waterDome(ocean, texture, index) {
  const mat = new T.ShaderMaterial({
    depthWrite: false,
    uniforms: { ...ocean, plate: { value: texture }, zone: { value: index } },
    vertexShader: `
      varying vec3 ray;
      void main(){
        vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.);
        ray=v.xyz*mat3(viewMatrix);
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader: `
      uniform sampler2D plate,noiseTex;
      uniform float time,deep,zone,lightLevel,vertical,daylight,lampMix;
      varying vec3 ray;
      vec3 panorama(vec2 p){
        float seam=fract(p.x+.5)-.5;
        if(abs(seam)>.078)return textureLod(plate,vec2(.07+.86*fract(p.x),p.y),0.).rgb;
        vec3 left=textureLod(plate,vec2(.93+.86*seam,p.y),0.).rgb;
        vec3 right=textureLod(plate,vec2(.07+.86*seam,p.y),0.).rgb;
        return mix(left,right,smoothstep(-.078,.078,seam));
      }
      float waves(vec2 uv){
        return texture2D(noiseTex,uv*.063+time*vec2(.0003,.001)).r*.46
          +texture2D(noiseTex,uv*.151-time*vec2(.001,.002)).r*.27
          +texture2D(noiseTex,uv*.28+time*vec2(.005,.0003)).r*.17
          +texture2D(noiseTex,uv*.57-time*vec2(.003,.002)).r*.1;
      }
      vec3 surfaceLight(vec3 d){
        vec2 pt=(d.xz/max(d.y,.14))*vec2(.75,1.24)+cameraPosition.xz*.038;
        float f=waves(pt);
        vec2 slope=vec2(waves(pt+vec2(.009,0.)),waves(pt+vec2(.0,.009)))-f;
        vec3 refracted=normalize(d+vec3(slope.x,0.,slope.y)*2.9);
        float hotspot=pow(max(0.,dot(refracted,normalize(vec3(.24,.72,-.65)))),16.);
        float scatter=pow(smoothstep(.39,.81,refracted.y),1.75);
        vec3 sea=mix(vec3(.001,.114,.18),vec3(.12,.81,.93),scatter);
        return sea*(.58+f*.79)+vec3(.98,1.,.96)*hotspot*1.67;
      }
      void main(){
        vec3 d=normalize(ray);
        float a=atan(d.x,-d.z);
        float u=a*.63661977+.5+.032*sin(3.*a);
        // Compress the polar caps smoothly into the haze, keeping the horizon sharp.
        float h=asin(d.y)*vertical;
        float v=.52+h;
        if(h<-.345)v=.175-.17*(1.-exp((h+.345)/.17));
        if(h>.389)v=.909+.085*(1.-exp((.389-h)/.085));
        float f=time*.034;
        vec2 uv=vec2(u,v);
        if(zone==1.)uv.x=1.-uv.x;
        if(zone==3.)uv.y=uv.y*.58+.27;
        if(zone==4.)uv.y=uv.y*.85+.12;
        if(deep<.5){
          float ripple=texture2D(noiseTex,uv*vec2(.11,.21)+vec2(.01*f,.035*f)).r-.5;
          uv+=vec2(.0015,.003)*ripple*smoothstep(.45,1.,v);
        }
        vec3 col=panorama(uv);
        if((h>.445 || h<-.44) && abs(h)<.62){
          float blend=smoothstep(.44,.63,abs(h));
          vec3 haze=vec3(0.);
          for(int i=1;i<=6;i++){
            float j=float(i)*blend;
            haze+=panorama(uv+vec2(j*.008,-sign(h)*j*.009));
            haze+=panorama(uv+vec2(-j*.008,-sign(h)*j*.006));
          }
          col=mix(col,haze/12.,blend);
        }
        float sha=texture2D(noiseTex,vec2(.032*u+.014*v+.001*f,.1)).r;
        col*=.95+.18*sha;
        if(deep<.5){
          float rayIntensity=0.;
          for(int j=0;j<7;j++){
            float k=float(j);
            vec2 q=vec2(.088*(d.x-.61*d.y)+.012*k+.0015*sin(f+k),.014*d.z+.0006*f+.132*k);
            rayIntensity+=pow(texture2D(noiseTex,q).r,4.);
          }
          col+=vec3(.015,.069,.076)*rayIntensity*smoothstep(-.36,.51,h)*(.4+.6*cos(a));
        }
        if(zone==1.)col*=vec3(.39,.81,1.24);
        if(zone==3.){
          col*=vec3(.7,1.96,1.56);
          col+=vec3(.001,.096,.11)*smoothstep(-.22,.58,h)*(.31+.68*pow(max(.0,cos(a)),4.));
        }
        if(zone==6.){
          // Sunlight arrives as a diffuse blue glow at the top of the
          // twilight zone. No visible surface or horizon.
          col*=vec3(.819,1.121,1.021);
          col+=vec3(.001,.061,.131)*smoothstep(-.23,.6,h)*(.39+.61*pow(max(0.,cos(a-.37)),2.));
        }
        if(zone==5.)col*=vec3(.56,1.,.86);
        if(h>.38){
          vec3 light=zone==6.?vec3(.004,.179,.426):deep>.5?vec3(.002,.015,.05):surfaceLight(d);
          col=mix(col,light,smoothstep(.38,.62,h));
        }
        float lift=smoothstep(.5,5.,cameraPosition.y)*(1.-deep);
        col=mix(col,vec3(.002,.074,.104),lift*(1.-smoothstep(-.41,-.04,h))*.88);
        col=mix(col,mix(vec3(.001,.033,.042),vec3(.0006,.002,.008),deep),1.-smoothstep(-.62,-.345,h));
        if(zone<4. || zone==6.) {
          float dusk=4.*daylight*(1.-daylight);
          vec3 cool=vec3(.06,.16,.34);
          col*=mix(cool,vec3(1.),daylight);
          col+=vec3(.078,.024,.003)*dusk*smoothstep(.04,.48,h)*(1.-deep)*max(.0,cos(a-.3));
        }
        if(deep>.5){
          vec3 dark=mix(vec3(.052,.09,.168),vec3(.011,.027,.052),step(4.,zone)*(1.-step(6.,zone)));
          col*=mix(dark,vec3(1.),lampMix);
        }
        gl_FragColor=vec4(col*lightLevel,1.);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), mat)
  mesh.frustumCulled = false
  // Draw at far depth after opaque bodies. Their covered pixels need no
  // panorama or surface-light samples. Transparent water layers follow.
  mesh.renderOrder = 100
  return mesh
}

export function livingMaterial(ocean, bend, phase, terrain = false) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    transparent: terrain,
    forceSinglePass: true,
    uniforms: {
      ...ocean,
      cycle: { value: phase },
      bend: { value: bend },
      pose: { value: 0 },
      sectionView: { value: 0 },
      extension: { value: 1 },
      jaw: { value: new T.Vector4() },
      protraction: { value: 0 },
      neck: { value: new T.Vector3() },
      cutEdge: { value: new T.Vector2() },
      bite: { value: 0 },
      claw: { value: new T.Vector2() },
      curl: { value: new T.Vector2() },
      chew: { value: 0 },
      fracture: { value: 0 },
      gaze: { value: 0 },
      inflation: { value: 0 },
      ribbons: { value: null },
      curve: { value: 0 },
      activity: { value: new T.Vector4(0, 0, 0, 0) },
      meal: { value: new T.Vector4(0, 0, 0, 0) },
      turns: { value: new T.Vector4(0, 0, 0, 0) },
      drive: { value: 0 },
      stroke: { value: new T.Vector4(0.5, 0.5, 0, 0) },
      swim: { value: new T.Vector4() },
      lean: { value: new T.Vector2() },
      fan: { value: new T.Vector2() },
      footLift: { value: new T.Vector3() },
      barbel: { value: 0 },
      belly: { value: 0 },
      webLift: { value: new Float32Array(8) },
      sole: { value: new T.Vector4() },
      brace: { value: 0 },
      feet: { value: new Float32Array(24 * 3) },
      alarm: { value: 0 },
      shine: { value: 1 },
      fade: { value: 1 },
    },
    defines: terrain ? { BOTTOM: 1 } : {},
    vertexShader: `
    #if defined(MEADOW) || defined(RAMP) || defined(SHELF)
    varying vec2 bedUV;
    #endif
    #ifndef BOTTOM
    uniform sampler2D ribbons;
    uniform float studio;
    attribute float visibility;
    varying vec2 param;
    varying float ambientVisibility;
    #endif
    attribute float kind;
    attribute vec4 joint;
    uniform float cycle,bend,time,current,pose,bite,curve,drive,gaze,inflation,chew,fracture,alarm;
    uniform vec2 lean,fan;
    uniform vec4 jaw, stroke, swim, turns, meal, activity;
    uniform float protraction;
    uniform vec3 neck;
    uniform float extension;
    uniform vec3 footLift, feet[24];
    uniform float webLift[8],barbel,belly;
    uniform vec4 sole;
    uniform float brace;
    uniform vec2 claw, curl;
    varying vec3 wpos,norm,pigment,local;
    varying float surface;
    #ifndef BOTTOM
      ${appendageStroke}
    #endif
    void main(){
      local=position; pigment=color;surface=kind;
      vec3 p=position;vec3 n=normal;
      #ifdef BOTTOM
        p+=joint.xyz*sin(time*.76+joint.w)*current;
        #if defined(MEADOW) || defined(RAMP) || defined(SHELF)
        bedUV=uv;
        #endif
        #ifdef MEADOW
        p.xz+=joint.xz*.53*current;
        #endif
      #else
        ambientVisibility=visibility;param=uv;
        bool walking=joint.w<=-64.;
        bool feeler=pose==7. && kind==7. && joint.x>0.;
        if(pose==43.||pose==34.){
          vec2 wave=mix(sole.xy,sole.zw,smoothstep(-.44,.44,local.z));
          float theta=pose==43.?joint.w:-local.x*5.36-.67*abs(local.z);
          float shove=dot(wave,vec2(cos(theta),sin(theta)));
          float lift=dot(wave,vec2(-sin(theta),cos(theta)));
          if(pose==43.){
            p+=joint.xyz*vec3(shove,lift,shove);
            if(kind==12.||length(local-vec3(1.42,-.25,0.))<.16)p.xy+=bite*vec2(-.086,-.029);
          }else{
            p+=joint.xyz*sin(cycle+joint.w)*(.88+.34*drive);
            if(kind!=60.){
              float reach=smoothstep(.011,.714,-local.y);
              p.y+=reach*(.033*lift-.021);
              p.x+=reach*.083*shove;
            }
          }
        }else if(walking){
          vec3 stepOffset=feet[int(-64.-joint.w)];
          if(pose==44.){
            float outer=clamp(curve*joint.z,-1.,1.);
            vec3 row=vec3(-.117,.078,joint.z*.056)*sin(cycle+joint.y+.28*outer)*(.48+.79*stroke.x+.16*outer);
            stepOffset=mix(row,stepOffset,brace);
          }
          p+=joint.x*stepOffset;
        }else if((pose==37. || pose==42.) && kind==11. && joint.y>0.){
          int hand=int(round(joint.w*1.59154943));
          float tip=smoothstep(0.,pose==37.?.046:.035,joint.y);
          p+=tip*feet[${FIRST_TENTACLE}+hand];
        }else if(pose==24. && joint.y>0.){
          float outer=clamp(curve*sign(local.z),-1.,1.);
          float effort=(.36+.84*stroke.x+.22*outer)*(1.-.68*brace);
          p+=joint.xyz*effort*sin(cycle+joint.w+.23*outer);
          p.y+=.061*brace*abs(local.z);
          float side=sign(local.z);
          float lift=(side<0.?webLift[0]:webLift[1])*side*smoothstep(.25,.68,abs(local.z));
          mat2 fold=mat2(cos(lift),-sin(lift),sin(lift),cos(lift));
          vec2 pivot=vec2(0.,.24*side);
          p.yz=pivot+fold*(p.yz-pivot);
          n.yz=fold*n.yz;
        }else if(pose==7. || pose==26.){
          // Thoracic feeding basket, swimming legs and sensory antennae
          // need different timing through the flexion and glide.
          float tail=feeler?0.:1.-smoothstep(-.4,.15,local.x);
          float rowing=.22+.97*mix(stroke.x,stroke.y,tail);
          float feeding=.51+.48*max(0.,bite);
          float effort=mix(local.y<0.?feeding:.81,rowing,tail);
          p+=joint.xyz*effort*sin(cycle+joint.w)*(1.-stroke.w*.59);
          p.x+=max(0.,bite)*.14*smoothstep(.01,.32,-local.y)*(1.-tail);
        }else if(any(notEqual(joint.xyz,vec3(0.))))p+=appendageStroke();
        // Fold the flexible illicium along the back. Keep its visible
        // bulb, point light and sensor location on the same arc.
        if(pose==1. && abs(joint.w-2.42)<.003 && joint.x>=0.){
          float t=clamp(joint.x/.112,0.,1.);
          float angle=(1.-extension)*(1.42+1.42*pow(t,.588));
          mat2 arc=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
          vec2 pivot=vec2(.708,.896);
          p.xy=pivot+arc*(p.xy-pivot);
          p.y-=.145*t*(1.-extension);
          n.xy=arc*n.xy;
        }
        // Lower jaws rotate around their hinge when the animal strikes.
        if(pose==0. && joint.w==-45.){
          float open=max(smoothstep(0.,.43,-bite),jaw.w*max(0.,bite));
          float breath=.017+.013*sin(cycle*.63);
          float angle=-jaw.z*open-breath*(1.-smoothstep(.05,.53,bite));
          angle*=smoothstep(jaw.x-.07,jaw.x+.086,local.x);
          mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
          p=local+joint.xyz*sin(cycle+17.32*joint.z);
          if(joint.z>0. && barbel>0.){
            float fold=barbel*smoothstep(.0,.105,joint.z);
            mat2 bendBack=mat2(cos(fold),-sin(fold),sin(fold),cos(fold));
            p.xy=vec2(2.068,-.469)+bendBack*(p.xy-vec2(2.068,-.469));
            n.xy=bendBack*n.xy;
          }
          p.xy=jaw.xy+rot*(p.xy-jaw.xy);
          n.xy=rot*n.xy;
        }
        if(pose==0. && joint.w==-46.){
          float gather=(.09+.04*sin(cycle*.67)+max(0.,bite))*smoothstep(2.2,2.38,local.x)*smoothstep(-.03,.09,-local.y);
          p.y-=.064*gather;
          p.z*=1.+.18*gather;
        }
        if(pose==1. && joint.y<-.00001 && joint.w>.54 && joint.w<.56){
          float closed=smoothstep(.01,.78,bite);
          float open=smoothstep(0.,.43,-bite);
          float idle=.051+.027*sin(cycle*.5)-drive*.076;
          float angle=mix(idle,jaw.z,closed)-open*jaw.w;
          angle*=smoothstep(jaw.x-.47,jaw.x+.06,local.x);
          mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
          p.xy=jaw.xy+rot*(p.xy-jaw.xy);
          n.xy=rot*n.xy;
        }
        // A rapid, localized protrusion of both jaw rims in Melanocetus.
        // The illicium and its light have a separate hinge.
        if(protraction>0. && abs(joint.w-2.42)>.004){
          float advance=smoothstep(.67,1.64,local.x)*smoothstep(.0,.43,-bite);
          p.x+=protraction*advance;
        }
        // The articulated placoderm head shield rotates up about its
        // posterior hinge. The depressed mandible follows the moving joint.
        if(neck.z>0. && local.x>neck.x-.21){
          float elevator=neck.z*smoothstep(.0,.392,-bite)*smoothstep(neck.x-.21,neck.x+.38,local.x);
          mat2 lift=mat2(cos(elevator),sin(elevator),-sin(elevator),cos(elevator));
          p.xy=neck.xy+lift*(p.xy-neck.xy);
          n.xy=lift*n.xy;
        }
        if(pose==2. && kind==8. && local.y<-.206 && abs(local.z)<.29 && abs(local.x-1.306)<.29){
          // A radial closure, independent of the pair of frontal appendages.
          float pull=smoothstep(.264,.416,-local.y);
          p.xz-=chew*.53*(local.xz-vec2(1.306,0.))*pull;
          p.y+=.018*chew*pull;
          n.xz+=chew*pull*(local.xz-vec2(1.306,0.));
        }
        if(pose==2. && joint.x>0.){
          float grasp=smoothstep(.1,.96,-local.y);
          p.x-=(bite*.38+.041*sin(cycle))*grasp;
          p.z*=1.-bite*.36*grasp;
          p.y+=bite*.32*grasp;
          float amount=joint.z<0.?curl.x:curl.y;
          float u=joint.w/1.31;
          float a=amount*smoothstep(.28,.95,u);
          mat2 fold=mat2(cos(a),-sin(a),sin(a),cos(a));
          vec2 elbow=vec2(2.07,-.39);
          p.xy=elbow+fold*(p.xy-elbow);
          p.y+=.315*amount*smoothstep(.12,.57,u);
          n.xy=fold*n.xy;
        }
        if(pose==8. && kind==7. && !walking){
          float flick=smoothstep(1.38,2.85,local.x);
          p.z-=.38*brace*flick;
          p.y+=.14*abs(brace)*flick;
          p.y+=joint.y*.43*sin(2.11*time+joint.w);
        }
        if((pose==8. || pose==23.) && fracture>0.){
          float seam=sin(21.73*local.x+2.73*local.z);
          float outer=smoothstep(.26,1.,abs(local.z));
          p.z+=sign(local.z)*outer*(.23+.11*seam)*fracture;
          p.y-=(.44+.29*seam)*outer*fracture;
          p.y*=1.-.39*fracture;
        }
        if(pose==3. && joint.x>0.){
          float extend=min(bite,0.), fold=max(bite,0.);
          float s=smoothstep(1.35,3.31,p.x);
          p.y+=s*(.16*sin(cycle*.61)-.4*extend);
          p.x-=s*.42*extend;
          p=mix(p,local,fold);
          p.y-=.53*fold*smoothstep(3.30,3.46,local.x)*(local.y+.401);
          const vec4 pivots[3]=vec4[3](${probeJoints.map(({ x, y, u, angle }) => `vec4(${x},${y},${u},${angle})`).join(',')});
          for(int i=0;i<3;i++){
            vec4 pivot=pivots[i];
            float a=fold*pivot.w*smoothstep(pivot.z-.12,pivot.z+.12,joint.w/1.31);
            mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
            p.xy=pivot.xy+rot*(p.xy-pivot.xy);
            n.xy=rot*n.xy;
          }
        }
        if(pose==4. && local.y<.32){
          // Both surfaces of the web descend together before it closes.
          float web=1.-smoothstep(.05,.32,local.y);
          float rim=smoothstep(.65,1.32,length(local.xz))*web;
          float reach=smoothstep(.61,1.03,local.x)*(1.-smoothstep(1.12,1.78,local.x));
          reach*=(1.-smoothstep(.06,.55,abs(local.z)))*web;
          float f=smoothstep(0.,.54,-p.y);
          p.xz*=1.-(.24*rim+.15*f)*bite;
          p.y-=(.62*stroke.w+.44*max(0.,bite))*rim+(.43*stroke.w+.19*max(0.,bite))*reach;
          if(length(local.xz)>.62){
            float arm=mod(atan(local.z,local.x)*1.27323954,8.);
            int i=min(7,int(arm));
            float lift=mix(webLift[i],webLift[(i+1)%8],smoothstep(.0,1.,fract(arm)));
            p.y+=lift*smoothstep(.92,1.44,length(local.xz));
          }
        }
        if(pose==5. || pose==48.){
          // Shell, aperture and eyes stay together. The arms streamline
          // behind a jet and close around prey during the transfer.
          float pulse=stroke.x*pow(max(0.,cos(cycle)),3.);
          if(joint.y>0.){
            float arm=clamp(joint.y/.172,0.,1.);
            float gather=arm*(bite*.61+.28*pulse);
            float center=pose==48.?-.263:-.046;
            p.y=center+(p.y-center)*(1.-gather);
            p.z*=1.-gather;
            p.x-=arm*(.37*bite+.095*pulse);
          }
        }
        if(pose==6.){
          float shoulder=1.-smoothstep(.09,.91,abs(local.x-.202));
          p.z+=.054*brace*shoulder;
          float f=smoothstep(.64,2.39,p.x);
          p.zy*=1.-bite*.56*f;
          p.x-=.33*bite*f;
        }
        if((pose==7. || pose==26.) && local.x<.12 && !feeler){
          // Curl successively at three abdominal hinges. Rotate the
          // entire tail fan with the last plate so it stays attached.
          float scale=pose==7.?1.22:1.;
          float fold=stroke.w*(pose==7.?1.52:1.86);
          float pump=(.024+.14*stroke.y)*sin(cycle+.63)*(1.-stroke.w);
          for(int j=0;j<3;j++){
            float f=float(j)*.5;
            vec2 hinge=vec2(scale*mix(-1.43,-.183,f),mix(-.055,.093,f));
            float weight=smoothstep(-.24,.29,hinge.x-local.x);
            float angle=weight*(fold+mix(1.3,.63,f)*pump)/3.;
            mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
            p.xy=hinge+rot*(p.xy-hinge);
            n.xy=rot*n.xy;
          }
          p.z*=1.+.39*stroke.w*smoothstep(1.48,1.94,-local.x/scale);
        }
        if(pose==9.)p.y+=.06*sin(cycle)*smoothstep(-.19,.4,p.y);
        if((pose==14. || pose==15. || pose==16.) && joint.w < -13.5){
          float angle=.011+.012*sin(cycle*.52)-.028*drive+.93*min(0.,bite);
          if(pose>=15.)angle+=.657*min(0.,bite)-.093*drive+.012*sin(cycle*.41);
          vec2 hinge=pose==14.?vec2(1.197,-.17):vec2(pose==15.?1.571:1.747,-.154);
          mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
          p.xy=hinge+rot*(local.xy-hinge);
          n.xy=rot*n.xy;
        }
        if(pose==18.) {
          // The holdfast stays fixed. Close arms inwards before folding
          // the tips over the calyx. The flow also moves the feeding zone.
          float blade=smoothstep(.202,1.63,local.y);
          float radial=smoothstep(.198,.97,length(local.xz));
          float towards=dot(local.xz,fan)/max(.19,length(local.xz));
          float fold=smoothstep(.15,.98,bite);
          fold+=.78*towards*fold*(1.-fold);
          float close=fold*max(blade,radial)*smoothstep(.218,.528,local.y);
          p.xz*=1.-close*.798;
          p.y-=close*(.212+.492*blade);
          p.xz+=4.*lean*smoothstep(-1.68,.96,local.y);
        }
        if(pose==42.){
          float flex=sin(cycle*.618-.791*local.x);
          if(walking)flex*=1.-joint.x;
          if(kind==11.)flex*=1.-smoothstep(.0,.035,joint.y);
          p.y+=smoothstep(-.62,.31,local.y)*.02*flex;
          p.z*=1.-.028*flex;
        }
        if(pose==41.){
          float mouth=smoothstep(2.005,2.466,local.x);
          float lower=kind==81.?uv.y:kind==82.?1.:kind==78.?.39*(1.-smoothstep(-.264,-.191,local.y)):0.;
          p.y-=bite*mouth*lower*.231;
          p.z*=1.+bite*mouth*.184;
          p.x+=.077*bite*mouth;
          if(kind==79.||kind==80.)p.y+=.032*sin(cycle*1.166-p.x*3.112)*smoothstep(.18, .761,abs(p.z));
        }
        if(pose==39.){
          if(kind>=73. && kind<=75.){
            vec3 stepOffset=feet[int(kind-73.)];
            float lift=kind==73.?footLift.x:kind==74.?footLift.y:footLift.z;
            float t=uv.x;
            float fold=clamp(bite+.14*(kind-74.)*sin(3.14159*bite),0.,1.);
            p+=t*stepOffset;
            p.y+=t*mix(lift,2.86,fold);
            p.x-=t*fold*(kind==73.?1.825:3.782);
            p.z*=1.-.67*t*fold;
            p.z+=.029*sin(time*1.32+kind)*t*(1.-t);
          }
          float wave=cycle+1.482*local.x;
          p.z+=.147*bite*max(0.,.72-local.x)*sin(wave);
          n.x-=.163*bite*max(0.,.72-local.x)*cos(wave)*n.z;
          if(kind==8. && local.x>1.66)p.y-=drive*.149*(local.x-1.66);
        }
        if(pose==38.) {
          float foot=smoothstep(1.24,2.518,abs(local.z));
          // Fold the walking legs inward to grasp the sides of a host.
          float fold=foot*smoothstep(.04,.96,bite+.096*sin(joint.y)*sin(3.14159*bite));
          p.z*=1.-.646*fold;
          p.y+=fold*1.221;
          p.x*=1.-.171*fold;
        }
        if(pose==37.) {
          float breath=.018*sin(1.763*time-1.11*local.x);
          if(walking)breath*=1.-joint.x;
          if(kind==11.)breath*=1.-smoothstep(.0,.046,joint.y);
          p.y+=breath*smoothstep(-1.,.2,local.y);
          p.z*=1.+breath;
        }
        if(pose==36.) {
          float anchor=mix(-4.49,3.,bite);
          float along=anchor-local.x;
          if(along>0.){
            int last=textureSize(ribbons,0).x-1;
            float u=clamp(along/texelFetch(ribbons,ivec2(0),0).a,0.,1.)*float(last);
            int i=min(int(floor(u)),last-1);
            vec3 start=texelFetch(ribbons,ivec2(i,0),0).xyz;
            vec3 end=texelFetch(ribbons,ivec2(i+1,0),0).xyz;
            vec3 right=mix(texelFetch(ribbons,ivec2(i,1),0).xyz,texelFetch(ribbons,ivec2(i+1,1),0).xyz,fract(u));
            vec3 up=mix(texelFetch(ribbons,ivec2(i,2),0).xyz,texelFetch(ribbons,ivec2(i+1,2),0).xyz,fract(u));
            vec3 across=normalize(cross(right,up));
            float neck=1.-.367*smoothstep(0.,.992,along);
            p=vec3(anchor,0.,0.)+mix(start,end,fract(u))+neck*(p.y*up+p.z*across);
            n=normalize(right*n.x+up*n.y+across*n.z);
          }
          float sway=(1.-smoothstep(.0,.552,bite))*(.33+.96*stroke.y);
          float wave=cycle+1.136*local.x;
          float reach=1.-smoothstep(-4.,3.836,local.x);
          p.z+=sway*(.36+.85*reach)*sin(wave)*reach;
          p.y+=sway*.116*reach*sin(wave-.71);
          p.y+=belly*(1.-smoothstep(2.7,4.1,local.x));
          n.x-=1.12*n.z*sway*reach*cos(wave);
        }
        if(pose==35.&&kind!=66.){
          // The embedded root stays fixed, including while the palps
          // collapse into the sheath above the exposed bone.
          float crown=smoothstep(-.962,.19,local.y);
          float palps=smoothstep(.24,.81,local.y);
          float tuck=smoothstep(.02,.57,bite);
          float neck=smoothstep(.15,1.,bite);
          p.xz*=1.-.894*mix(neck,tuck,palps)*crown;
          p.y-=.732*neck*max(0.,local.y+1.18);
          p.xz+=4.*lean*crown*(1.-.82*neck);
        }
        if(pose==33.){
          if(kind>=57. && kind<=59.){
            float side=sign(local.z);
            float close=claw.x*side<0.?0.:bite;
            float amount=smoothstep(-.678,2.345,local.x);
            float sweep=sin(cycle*.516+side*1.913);
            p.z+=side*(.167*sweep-.375*close)*amount;
            p.y+=(.077*sweep+.48*close)*amount;
            if(kind==58.)p.y-=close*.174*smoothstep(1.81,2.34,local.x);
            p.x-=amount*amount*close*.486;
            float fold=claw.x*side>0.?claw.y*smoothstep(.43,1.47,local.x):0.;
            float angle=-side*1.57*fold;
            mat2 pivot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
            vec2 elbow=vec2(.9,side*1.07);
            p.xz=elbow+pivot*(p.xz-elbow);
            n.xz=pivot*n.xz;
            p.y-=.17*fold;
          }
        }
        if(pose==20. && kind>=62. && kind<=64.){
          float folded=smoothstep(.15,.61,bite);
          p.xz*=1.-folded*(.545+.156*smoothstep(1.05,1.54,local.y));
          p.y-=bite*(.418+.79*(local.y+.36));
          p.xz+=4.*lean*smoothstep(-.39,1.24,p.y)*(1.-.72*bite);
          float forward=smoothstep(-.31,1.71,local.y);
          p.x+=.133*forward*sin(cycle+.11)*(.89-bite);
          // The sleeve is stationary. Fan out only above the lip.
          p.xz*=mix(min(1.,.227/max(.001,length(p.xz))),1.,smoothstep(-.164,.17,p.y));
        }
        if(pose==19.) {
          // Fold the exposed branchiae into the bore before withdrawal.
          if(kind==56.||kind==54.){
            float plume=smoothstep(.813,1.367,local.y);
            p.xz*=1.-smoothstep(.0,.442,bite)*(.486+.341*plume);
            p.y-=bite*(.654+.631*(local.y-.883));
            p.xz*=mix(min(1.,.153/max(.001,length(p.xz))),1.,smoothstep(.84,1.06,p.y));
          }
          // Bend the branchiae around the same axis as the tube at
          // their new height, even in a strong transverse current.
          p.xz+=4.*lean*smoothstep(-.73,1.19,p.y);
        }
        if(kind==50.) {
          float arm=-32.-joint.w;
          if(studio>.5){
            float wave=cycle*.659-uv.x*8.9+arm*1.819;
            p.yz+=vec2(.214*sin(wave),.279*cos(.868*wave))*uv.x;
          } else {
            int last=textureSize(ribbons,0).x-1;
            float stepForArm=uv.x*float(last);
            int i=min(int(floor(stepForArm)),last-1);
            vec3 left=texelFetch(ribbons,ivec2(i,int(arm)),0).xyz;
            vec3 right=texelFetch(ribbons,ivec2(i+1,int(arm)),0).xyz;
            p+=mix(left,right,stepForArm-float(i));
            n.x+=dot(right.yz-left.yz,n.yz)*float(last)/4.377;
          }
        }
        if(pose==31.){
          // The mantle empties first. Trailing arms line up after the
          // jet, independently of the tentacle strike and ink release.
          float jet=max(stroke.w,.7*smoothstep(.74,1.,alarm));
          float pressure=(.024+.039*stroke.x)*sin(cycle)-.219*jet;
          float sleeve=1.-smoothstep(-.04,.29,p.x);
          p.yz*=1.+pressure*sleeve;
          float reach=smoothstep(.693,2.36,p.x);
          float trail=max(stroke.y*.36,smoothstep(.34,1.,jet));
          p.yz*=1.-max(.673*max(0.,bite),.54*trail)*reach+.32*min(0.,bite)*reach;
          p.x+=(-.716*max(0.,bite)+.221*max(0.,-bite)+.16*trail)*reach;
        }
        if(pose==30.){
          if(joint.w < -29.5){
            float panel=smoothstep(.612,.981,local.x);
            float angle=-.61*bite*panel;
            float bag=sin(3.141592*clamp((p.x-.594)/1.928,0.,1.));
            float under=smoothstep(.093,.424,-p.y);
            p.y-=.653*inflation*bag*under;
            p.z*=1.+.647*bag*inflation;
            vec2 hinge=vec2(.981,-.087);
            mat2 r=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
            p.xy=hinge+r*(p.xy-hinge);
            n.xy=r*n.xy;
          } else if(p.x < -.5){
            float along=max(0.,-.5-p.x);
            float wave=.579*cycle+1.091*p.x;
            float power=.18+.83*stroke.y;
            p.y+=.148*power*along*along*sin(wave);
            p.x+=.114*power*along*along*(.61+.39*cos(wave));
          }
        }
        if(pose==29.) {
          float wave=cycle+1.988*p.x;
          float amp=.112+.207*clamp((1.68-p.x)/2.93,0.,1.);
          float slope=amp*1.988*cos(wave);
          p.x-=p.z*slope;
          p.z+=amp*sin(wave);
          n.xz=mat2(1.,slope,-slope,1.)*n.xz;
        }
        if(pose==28.) {
          if(joint.w < -27.5) {
            vec2 center=vec2(1.422,-.092);
            mat2 r=mat2(cos(gaze),-sin(gaze),sin(gaze),cos(gaze));
            p.xy=center+r*(p.xy-center);
            n.xy=r*n.xy;
          }
          if(p.x>2.185 && p.y<-.32) p.y+=min(0.,bite)*.236*smoothstep(2.185,2.337,p.x);
        }
        if(pose==27.){
          float flick=max(stroke.w,.58*stroke.x);
          float sweep=smoothstep(.13,.604,-local.y);
          p.z*=1.-.48*flick*smoothstep(.225,.511,abs(local.z));
          p.x-=sweep*(.47*flick-.16*stroke.y*(1.-flick));
          p.y+=sweep*.147*stroke.w;
        }
        if(pose==25.){
          float wave=1.046*p.x+.578*cycle;
          float t=(1.-smoothstep(-2.9,2.5,p.x))*(.21+.78*stroke.y);
          p.y+=.214*t*sin(1.7*wave)+.071*t*sin(wave*2.83);
          n.x-=n.y*t*(.381*cos(1.7*wave)+.21*cos(wave*2.83));
          p.x+=smoothstep(3.346,3.57,p.x)*(.052*bite+.043*max(0.,-bite));
        }
        if(pose==24. && joint.w < -23.5){
          float angle=-.061+.03*sin(.61*cycle)+.646*min(0.,bite)+.094*max(0.,bite);
          vec2 hinge=vec2(1.574,-.136);
          mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
          p.xy=hinge+rot*(local.xy-hinge); n.xy=rot*n.xy;
        }
        if(pose==23.){
          // Spine-supported feeding coils sit inside a hinged valve.
          if(kind==35.) {
            float shut=smoothstep(.18,.98,bite);
            float angle=.135*shut-.012*sin(cycle*.661)*(1.-shut);
            mat2 hinge=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
            p.yz=vec2(0.,-.784)+hinge*(local.yz+vec2(0.,.784));
            n.yz=hinge*n.yz;
          }
          if(kind==37. && joint.y>0.){
            // Pull the soft fringe inside ahead of the hinged valve.
            // Leave the calcified spiral supports in place.
            float free=clamp(joint.y/.063,0.,1.);
            float tuck=smoothstep(.15,.57,bite);
            p.z-=.349*free*tuck;
            p.y-=.205*free*tuck;
            p.xz+=4.*lean*free*(1.-tuck)*smoothstep(-.4,.76,local.z);
          }
        }
        if(pose==22.){
          float mantle=smoothstep(-1.83,-.21,local.x)*(1.-smoothstep(.88,1.17,local.x));
          p.yz*=1.-.18*stroke.w*mantle;
          float trail=max(.29*stroke.y,.88*smoothstep(.24,1.,stroke.w));
          float gather=smoothstep(1.544,2.11,local.x)*max(bite*.966,trail);
          p.yz*=1.-.77*gather;
          p.x-=.339*gather;
        }
        if(pose==21. && joint.w < -20.5){
          float angle=-.119-.026*sin(.69*cycle)-.043*drive-.976*max(0.,-bite)+.156*max(0.,bite);
          vec2 hinge=vec2(1.016,-.222);
          mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
          p.xy=hinge+rot*(local.xy-hinge); n.xy=rot*n.xy;
        }
        if(pose==17. && joint.w < -16.5){
          float angle=.022*sin(cycle*.716)-.347*max(0.,sin(3.14159*bite));
          vec2 hinge=vec2(1.526,-.134);
          mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
          p.xy=hinge+rot*(local.xy-hinge); n.xy=rot*n.xy;
        }
        if(pose==13. && p.x>1.837){
          float rim=smoothstep(1.84,2.0,p.x);
          p.yz*=1.+rim*(.17*bite+.049*sin(.73*cycle));
        }
        if(pose==12.){
          if(joint.w< -11.5){
            float side=sign(local.z);
            vec3 hinge=vec3(.978,-.12,side*.452);
            vec3 arm=local-hinge;
            float reach=smoothstep(.035,.58,length(arm.xz));
            float outer=clamp(curve*side,-1.,1.);
            float power=(.083+.451*stroke.x)*(1.-.51*max(0.,bite));
            float sweep=sin(cycle+.36*outer)*power*(1.+.29*outer)*side;
            // Rotate at the joint and feather the distal blade on recovery.
            float twist=side*(.13+.53*cos(cycle+.36*outer)+.42*max(0.,-outer))*smoothstep(.0,1.,.55-local.x);
            mat2 feather=mat2(cos(twist),sin(twist),-sin(twist),cos(twist));
            float spine=side*(.765+.15*sin(clamp(.28-local.x,0.,1.38)*1.72));
            arm.yz=feather*(arm.yz-vec2(-.2,spine))+vec2(-.2,spine);
            arm.y+=.107*cos(cycle+.59+.36*outer)*reach*(.37+.86*stroke.x);
            mat2 swing=mat2(cos(sweep),sin(sweep),-sin(sweep),cos(sweep));
            arm.xz=swing*arm.xz;
            n.yz=feather*n.yz; n.xz=swing*n.xz;
            p=hinge+arm;
          } else if(local.x>1.3 && local.y<-.09){
            float grasp=bite*smoothstep(.09,.49,-local.y);
            p.z*=1.-.47*grasp;
            p.x-=.147*grasp;
            p.y+=.14*grasp;
          } else if(local.x<-.37){
            float angle=clamp(curve,-1.,1.)*.178*smoothstep(.37,1.89,-local.x);
            mat2 hinge=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
            p.xz=vec2(-.37,0.)+hinge*(p.xz+vec2(.37,0.));
            n.xz=hinge*n.xz;
          }
        }
        if(pose==11. && p.x>1. && p.y<-.18){
          float gather=bite*smoothstep(.18,1.36,-local.y);
          p.z*=1.-gather*.44;
          p.xy+=vec2(-.22,.19)*gather;
        }
        if(pose==10.){
          float flex=smoothstep(.76,2.2,local.x);
          if(walking)flex*=1.-joint.x;
          p.y+=flex*(.083*sin(cycle*.54)-.39*bite);
          p.z+=flex*.079*cos(cycle*.39);
        }
        if(abs(activity.z)>.0001 && !walking) {
          float hand=activity.z*sign(local.z);
          float sweep=max(0.,hand)*smoothstep(.46,1.95,local.x);
          if(feeler || kind==7. || (pose==33. && kind>=57. && kind<=59.)){
            p.y+=sweep*.33;
            p.z*=1.-sweep*.44;
            p.x-=sweep*.25;
          }else if((pose==26.||pose==40.||pose==27.||pose==45.||pose==2.||pose==3.||pose==11.||pose==12.) && joint.w>-23. && dot(joint.xyz,joint.xyz)>.0001){
            p.y+=sweep*.153;
            p.z*=1.-sweep*.37;
          }
        }
        if(activity.w>0. && !walking){
          float raise=activity.w*smoothstep(.38,1.76,local.x);
          if(feeler || kind==7. || (pose==33. && kind>=57. && kind<=59.)){
            p.y+=raise*.39;
            p.z*=1.+raise*.17;
          }
        }
        if(activity.x>0. && !walking){
          float flank=1.-smoothstep(.07,1.36,abs(local.x+.6));
          p.yz*=1.-.076*activity.x*flank;
          p.y+=.134*activity.x*smoothstep(.31,2.14,-local.x);
        }
        ${attentionPose}
        ${axialWave}
        if((pose==0.||pose==24.) && belly>0.) {
          float u=clamp((local.x+.71)/2.33,0.,1.);
          p.y+=belly*(1.-smoothstep(0.,1.,u));
          n.x+=n.y * (6./2.33)*belly*u*(1.-u);
        }
      #endif
      vec4 w=modelMatrix*vec4(p,1.);
      wpos=w.xyz;
      norm=normalize(mat3(modelMatrix)*n);
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
    fragmentShader: terrain
      ? `
    varying vec3 wpos,norm,pigment,local;
    varying float surface;
    #if defined(MEADOW) || defined(RAMP) || defined(SHELF)
    varying vec2 bedUV;
    #endif
    uniform float deep,time,lightLevel,explore,daylight,lampMix,tissue,focusRange,focusBed;
    uniform int footCount;
    uniform float footRadius;
    uniform vec3 contactFeet[24];
    uniform vec4 lureLight,pulseA,pulseB;
    uniform sampler2D occluders;
    uniform mat4 worldToSun;
    float blocker(vec3 uv,vec2 delta){
      float height=(uv.z-texture2D(occluders,uv.xy+delta).x)*36.;
      return smoothstep(.012,.078,height)*(1.-smoothstep(.6,5.8,height));
    }
    float animalShadow(vec3 pos){
      vec3 uv=(worldToSun*vec4(pos,1.)).xyz*.5+.5;
      if(max(abs(uv.x-.5),abs(uv.y-.5))>.494)return 0.;
      vec2 x=vec2(.0024,0.);
      vec2 y=x.yx;
      float v=blocker(uv,vec2(0.))*2.;
      v+=blocker(uv,x)+blocker(uv,-x)+blocker(uv,y)+blocker(uv,-y);
      v+=blocker(uv,x+y)+blocker(uv,-x+y)+blocker(uv,x-y)+blocker(uv,-x-y);
      return v*.1;
    }
    float glow(vec3 n,vec4 source){
      vec3 delta=source.xyz-wpos;
      float d2=dot(delta,delta)+.0001;
      float facing=max(0.,dot(n,delta*inversesqrt(d2)));
      return source.w*(.19+.81*facing)*(1.-smoothstep(.1,6.8,d2))/(1.+2.8*d2);
    }
    uniform vec3 fogTint;
    uniform sampler2D noiseTex;
    #ifdef GROUND_LIGHT
    uniform sampler2D horizon;
    uniform float groundScale;
    #endif
    float noise(vec2 uv){return texture2D(noiseTex,uv).r;}
    #if defined(SEDIMENT) || defined(SHELF)
    // Blend projections in object space. A vertical rock face must keep
    // the same grain size as the upper surface when viewed up close.
    float grain(vec3 p,vec3 w) {
      return dot(w,vec3(noise(p.zy),noise(p.xz),noise(p.xy)));
    }
    #endif
    void main(){
      vec3 toEye=cameraPosition-wpos;
      float dist=length(toEye);
      vec3 e=toEye/dist;
      // Discard the invisible rim before triplanar grain, caustics and
      // depth-map taps. Later masks can only decrease this opacity.
      float rise=smoothstep(1.,5.,cameraPosition.y);
      #ifdef SEDIMENT
        float rim=1.-smoothstep(${bedFade},max(abs(wpos.x),abs(wpos.z)));
        float alpha=(1.-smoothstep(10.5+rise,16.75+rise,dist))*rim;
      #elif defined(VENT)
        float alpha=1.-smoothstep(17.,22.,dist);
      #else
        float horizontal=1.-smoothstep(.35,.71,e.y);
        float alpha=mix(1.,1.-smoothstep(5.8,9.6,dist),horizontal);
        alpha=mix(alpha,1.-smoothstep(10.+rise*3.,16.+rise*3.,dist),max(explore,rise));
        #ifdef SHELF
          alpha*=1.-smoothstep(${bedFade},max(abs(wpos.x),abs(wpos.z)));
        #endif
      #endif
      if(alpha<.02)discard;
      vec3 n=normalize(norm);
      if(dot(n,e)<0.)n=-n;
      vec3 sun=normalize(vec3(.32,1.,-.24));
      vec2 p=local.xy+local.z*vec2(.43,.74);
      vec2 sea=wpos.xz*.049+wpos.y*.021;
      float t=time*.008;
      #if defined(SEDIMENT) || defined(SHELF)
      vec3 weight=pow(abs(n),vec3(4.));
      weight/=dot(weight,vec3(1.));
      float a=grain(local*.056,weight);
      float b=grain(local*.219,weight);
      float c=grain(local*.695,weight);
      float fleck=grain(local*.017,weight);
      #else
      float a=noise(p*.058);
      float b=noise(p*.21);
      float c=noise(p*.64);
      float fleck=noise(p*.019);
      #endif
      float mottling=.4*a+.28*b+.28*fleck+.2*c;
      float sheen=step(.5,surface)*(1.-step(1.5,surface));
      vec3 base=pigment*(.32+mottling);
      n=normalize(n+(vec3(a,b,c)-.5)*.27);
      #if defined(VENT) || defined(BASALT) || defined(FALL) || defined(TRENCH) || defined(SHELF)
      float gravel=noise(p*1.858);
      float mica=noise((local.xy+local.z*vec2(-.574,.233))*2.786);
      vec3 nx=dFdx(wpos),ny=dFdy(wpos);
      vec3 X=cross(ny,n),Y=cross(n,nx);
      float det=dot(X,nx);
      float ridges=.551*gravel+.449*mica+.543*c+.516*b;
      vec3 microNormal=(X*dFdx(ridges)+Y*dFdy(ridges))*sign(det)/max(abs(det),1e-9);
      n=normalize(n-.0043*microNormal/(1.+length(microNormal)*.0033));
      base*=.581+.648*gravel+.274*mica;
      #endif
      #ifdef SHELF
        // Sand, broken shale, sponge walls and soft fronds share one
        // draw call. Anchor the pattern to the surface during a swell.
        float nearDetail=1.-smoothstep(.11,.91,length(fwidth(local))*18.);
        if(surface<.5) {
          float grainLine=local.y-.134*local.x+.096*local.z+.049*fleck+.014*a+.006*b;
          float bands=sin(79.*grainLine)+.56*sin(163.*grainLine+.42);
          float seam=smoothstep(.62,.982,cos(46.*grainLine+2.53*fleck))*(.26+.74*nearDetail);
          float oxide=smoothstep(.51,.826,.41*fleck+.42*a+.17*c);
          base*=vec3(.948,1.023,1.09)*(.995+.089*bands-.442*seam);
          base+=oxide*vec3(.099,.038,.006)*(.48+.72*b);
          base+=vec3(.054,.063,.073)*smoothstep(.76,.902,.37*c+.63*gravel);
          n=normalize(n+vec3(-.055,.132,-.046)*seam*nearDetail);
        } else if(surface<2.5) {
          float surge=8.1*local.z-3.86*local.x+.29*fleck+1.4*sin(2.32*local.x-1.84*local.z);
          float sand=.842+.096*sin(surge)+.048*sin(2.*surge-.72)+.237*gravel;
          float shell=smoothstep(.726,.896,.21*c+.79*mica)*nearDetail;
          base=base*vec3(.963,1.045,1.065)*sand+shell*vec3(.53,.419,.279);
          base*=1.-.36*(1.-smoothstep(.089,.214,.67*gravel+.33*c));
          n=normalize(n+cos(surge)*vec3(-.037,0.,.063));
        } else if(surface<3.5) {
          // Stagger adjacent rings of ostia. At distance, blend back to
          // the mean surface rather than flashing subpixel holes.
          vec2 pores=vec2(bedUV.y*27.,local.y*32.);
          float fade=1.-smoothstep(.23,.923,max(fwidth(pores.x),fwidth(pores.y)));
          pores.x+=.5*mod(floor(pores.y),2.);
          float d=length(fract(pores+.262*(vec2(b,c)-.5))-.5);
          float hole=1.-smoothstep(.109,.271,d);
          float lip=1.-smoothstep(.025,.12,abs(d-.291));
          base*=.912+(.37*lip-.789*hole)*fade+.17*cos(100.531*bedUV.y+.351*a);
          base*=.77+.36*smoothstep(0.,.58,bedUV.x);
          base*=1.-.63*smoothstep(.72,.99,bedUV.x);
        } else {
          base*=vec3(1.025,1.091,.981)*(.879+.24*b);
          base+=pigment*.225*smoothstep(.38,1.,bedUV.x);
        }
      #endif
      #ifdef SEDIMENT
      if(surface<.5){
        float line=sin(59.*local.y+.37*local.z+2.15*fleck+.55*a);
        base*=vec3(.93,.982,.962)+.088*line+.257*(b-.33);
        base+=vec3(.068,.049,.025)*smoothstep(.56,.828,fleck)*smoothstep(.46,.72,c);
      } else if(surface>1.5 && surface<2.5) {
        #ifdef LAGOON
        // Offset lines on the lee side of each sand ripple.
        vec2 q=local.xz;
        float ripple=7.12*q.y-1.22*q.x+.73*cos(.896*q.x+.58*q.y)+.55*sin(2.416*q.x)*cos(.88*q.y);
        float shellHash=noise(q*1.713);
        float sediment=.91+.105*sin(ripple)+.066*cos(2.*ripple-.92)+.172*(shellHash-.5);
        base*=sediment;
        n=normalize(n+vec3(-.021,0.,.102)*sin(ripple));
        #else
        float sand=noise(local.xz*2.081);
        base*=.92+.143*sin(local.z*5.37-local.x*.97)+.315*(sand-.5);
        #endif
      } else if(surface>2.5 && surface<3.5){
        vec2 uv=(wpos.xz+wpos.y*.4)*17.+.25*(vec2(a,b)-.5);
        uv.x+=.5*mod(floor(uv.y),2.);
        float pores=1.-smoothstep(.08,.34,length(fract(uv)-.5));
        base*=1.-.572*pores;
      } else if(surface>3.5 && surface<4.5){
        vec2 uv=(wpos.xz+wpos.y*.293)*14.+.097*(vec2(a,b)-.5);
        uv.x+=.5*mod(floor(uv.y),2.);
        vec2 edge=abs(fract(uv)-.5);
        float cell=max(edge.x*.866+edge.y*.5,edge.y);
        float rim=smoothstep(.272,.469,cell);
        base=base*(.431+rim*.84)+vec3(.103,.057,.037)*rim;
      }
      #endif
      float ndv=clamp(dot(n,e),0.,1.);
      float edge=pow(1.-ndv,3.);
      float up=clamp(n.y*.5+.5,0.,1.);
      float direct=max(dot(n,sun),0.);
      float bright=0.;
      if(deep<.5){
        float caustic=abs(noise(sea*.207+vec2(t*.18,0.))+noise(sea*.154-vec2(.0,t*.31))-1.);
        bright=pow(max(0.,1.-caustic),13.)*daylight;
      }
      vec3 ambient=mix(vec3(.1,.125,.18),vec3(.41,.64,.81),up);
      vec3 halfway=normalize(e+sun);
      float spec=pow(max(dot(halfway,n),0.),20.+sheen*42.)*(.07+.55*sheen);
      vec3 reflection=reflect(-e,n);
      float glint=smoothstep(.56,.99,reflection.y);
      vec3 col=base*(ambient+direct*vec3(1.14,1.07,.91)*(.84+bright*.49));
      col+=vec3(.62,.94,1.)*(spec+glint*(.015+sheen*.061)+edge*up*(.24+.19*sheen));
      col+=vec3(.1,.62,.71)*pow(up,5.)*edge*.53;
      col*=lightLevel*(1.-deep*.22);
      col*=mix(vec3(.32,.53,.81),vec3(1.),daylight);
      vec3 adaptation=mix(vec3(.005,.019,.063),vec3(1.),lampMix);
      col*=adaptation;
      if(deep>.5){
        if(lureLight.w>.001)col+=vec3(.083,.76,.79)*glow(n,lureLight);
        if(pulseA.w>.001)col+=vec3(.039,.31,.99)*(glow(n,pulseA)+glow(n,pulseB));
      }
      float fog=1.-exp(-.123*max(0.,dist-5.));
        col*=.54;
        fog*=1.-.65*rise;
        float shade=animalShadow(wpos);
        col*=1.-mix(.29,.71,daylight)*(1.-deep*.33)*shade;
        col*=.77+.26*noise(sea*.63)+.21*noise(sea*4.);
        col+=vec3(.08,.105,.08)*bright*up*(1.-deep)*.66;
        #ifdef SEDIMENT
          fog=1.-exp(-.124*max(0.,dist-4.61));
          float caustics=0.;
          if(deep<.5){
            vec2 q=wpos.xz;
            vec2 w=vec2(noise(.021*q+vec2(.0,t*.34)),noise(q*.023+vec2(t*.41,.17)));
            float filament=abs(sin(q.x*2.04+4.62*w.x+time*.283)+cos(q.y*2.85+w.y*3.81-time*.167));
            caustics=exp(-12.*filament)+.234*exp(-4.1*filament);
          }
          col*=vec3(.78,1.14,1.042)+daylight*up*caustics*vec3(.614,.49,.29);
        #endif
        #ifdef MEADOW
          if(surface>4.5 && surface<5.5){
            float edge=abs(2.*bedUV.y-1.);
            float strand=bedUV.x*19.-edge*1.21;
            float width=abs(fract(strand)-.5);
            float detail=1.-smoothstep(.16,.8,fwidth(strand));
            if(edge>.19 && width>.27+(1.-detail)*.3)discard;
            col=col*vec3(1.66,1.012,.883)+pigment*(.22+.27*(1.-edge))*lightLevel*daylight;
          }
          col*=vec3(.962,1.024,1.171);
        #endif
        #ifdef RAMP
          if(surface>6.5){
            // Elongated windows between the radial branches of a fan.
            vec2 cell=vec2(23.*bedUV.x,42.*bedUV.y+sin(bedUV.x*5.)*.193)+.177*vec2(a,b);
            float spacing=max(fwidth(cell.x),fwidth(cell.y));
            cell.x+=.5*mod(floor(cell.y),2.);
            float window=length((fract(cell)-.5)*vec2(.842,1.193));
            float coarse=smoothstep(.39,.883,spacing);
            if(window < .301*(1.-coarse) && bedUV.x>.111)discard;
            col*=.54+.82*smoothstep(.253,.41,window);
            col+=pigment*daylight*(.105+.174*bedUV.x)*lightLevel;
            alpha*=1.-coarse*.41;
          } else if(surface>5.5){
            float dressed=local.y*61.+2.5*fleck+.314*a-.893*local.x;
            float seams=sin(dressed)*.693+.362*cos(.447*dressed);
            float grains=noise((local.xy+local.z*vec2(.54,.22))*2.146);
            float textureLevel=1.-smoothstep(.19,1.,length(fwidth(local)) * 22.);
            float stain=smoothstep(.42,.87,.673*fleck+.327*a);
            col*=.76+.17*seams+.344*grains+.063*b;
            col+=vec3(.018,.018,.016)*daylight*stain*textureLevel;
            col*=mix(vec3(.91,.913,1.09),vec3(1.38,1.096,.952),stain);

          }
          col*=vec3(.963,.957,1.087);
        #endif
        #ifdef TRENCH
          // Small faults expose bands of different mineral content.
          float face=smoothstep(-3.191,-2.035,local.y);
          float bedrock=max(face,1.-smoothstep(.12,.59,abs(n.y)));
          float strata=local.y+.197*local.z-.093*abs(local.x)+.139*fleck+.063*a+.019*c;
          float layer=.5+.5*cos(26.*strata);
          float fissure=smoothstep(.871,.987,layer);
          float dike=smoothstep(.945,1.,.5+.5*cos(8.66*strata+.812*b));
          col*=mix(vec3(1.26,1.04,.973),vec3(.836,.763,.851),bedrock);
          col*=.826+.277*gravel+.085*mica;
          col+=vec3(.063,.074,.084)*lightLevel*adaptation*dike*bedrock*(.619+.73*a);
          col*=1.-.457*bedrock*fissure;
          if(surface>5.5 && surface<6.5){
            col*=vec3(1.164,1.213,1.167)*(.703+.37*b+.21*mica);
            col+=.076*lightLevel*adaptation*spec;
          }
          if(surface>6.5){
            float fiber=sin(113.*local.y+42.*local.z+2.84*a+.539*c);
            col=col*vec3(1.62,.872,.621)*(.894+.126*fiber-.381*a)+pigment*lightLevel*adaptation*(.063+.18*direct);
          }
          float cone=1.-smoothstep(3.72,10.864,length(local.xz));
          col*=.986+.376*cone;
          alpha*=1.-smoothstep(${bedFade},abs(local.x));
          fog=1.-exp(-.142*max(0.,dist-5.32));
        #endif
        #ifdef FALL
          if(surface>7.5) {
            float stain=smoothstep(.535,.819,.48*a+.374*b+.146*c);
            float pits=smoothstep(.591,.81,mica*.447+gravel*.327+.226*b);
            vec3 lamp=adaptation*lightLevel;
            if(surface<8.5){
              // Porous, oil-stained bone. The upper faces bleach as
              // scavengers remove the remaining soft material.
              col=mix(col*vec3(1.35,.932,.674),pigment*vec3(1.256,1.284,1.292)*lamp*(.097+.43*up+.51*direct),.51);
              col*=mix(vec3(1.),vec3(.563,.348,.211),stain);
              col*=.813+.391*gravel-.435*pits-.084*tissue;
              col*=.416+.684*smoothstep(-3.42,-2.62,local.y);
              col+=vec3(.086,.139,.179)*lamp*(spec+.26*glint+.413*edge);
            } else if(surface<9.5) {
              float cover=.27*b+.418*fleck+.31*c;
              if(cover>.813*tissue)discard;
              col=mix(col,pigment*vec3(.95,.796,.71)*lamp*(.069+.615*up),.57);
              col*=.708+.532*gravel;
            } else {
              col=pigment*lamp*(.464+.672*up);
            }
          } else {
            float debris=smoothstep(.594,.852,.42*fleck+.317*b+.263*c);
            col=col*vec3(1.016,.896,.874)*(.931-.381*debris)+vec3(.011,.016,.024)*adaptation*gravel;
          }
        #endif
        #ifdef BASALT
          float spot=smoothstep(.64,.89,.647*fleck+.353*b);
          vec3 salt=vec3(.292,.219,.113)*spot;
          if(surface<3.5){
            float sharp=abs(gravel-.5);
            col=(col*vec3(1.283,.948,.741)+salt*up*lightLevel*adaptation)*(.716+sharp*.844);
          }else if(surface<4.5){
            col=col*.384+pigment*vec3(.75,.419,.342)*lightLevel*adaptation*(.15+up)*(.63+.553*gravel);
          }else if(surface<5.5) {
            col*=vec3(1.72,1.28,1.09)*(.93+.168*sin(local.y*128.+.432*a));
          }else{
            col*=vec3(1.179,.827,.691)*(.843+.117*c+.151*cos(local.y*119.));
          }
        #endif
        #ifdef VENT
          float iron=smoothstep(.609,.841,.527*b+.293*c+.18*a);
          float salt=smoothstep(.566,.84,.278*fleck+.417*a+.305*mica);
          float pores=gravel;
          float pits=smoothstep(.679,.862,.62*pores+.38*c);
          float mask=1.-smoothstep(.1,.88,length(fwidth(local))*19.);
          float strata=cos(91.*local.y+2.46*b+5.24*a);
          vec3 oxide=vec3(.126,.047,.011)*iron+.171*salt;
          col=(col*vec3(.917,.619,.416)+oxide*(.126+.376*up)*lightLevel*adaptation);
          col*=(.712+.429*a+.529*(pores-.5)+(.16*strata-.54*pits)*mask);
          fog*=.44;
          col*=2.23;
        #endif
        // The continuous sediment grid (kind 2) stays solid. Reefs batch
        // sponges, fronds and rock faces into this same material. Fade only
        // the part of the foreground covering the jaws, even with a wide lens.
        if (focusRange>0. && abs(surface-2.)>.1){
          vec3 view=(viewMatrix*vec4(wpos,1.)).xyz;
          float depth=max(.001,-view.z);
          float margin=smoothstep(.27,.58,length(view.xy)/depth);
          // A walker must keep the ledge visible under its feet.
          float support=1.-smoothstep(-.01,.043,(wpos.y-focusBed)/focusRange);
          alpha*=max(support,max(margin,smoothstep(1.022,1.203,depth/focusRange)));
        }
        if(alpha<.02)discard;
        if(footCount>0){
          float dist=footRadius*footRadius;
          for(int i=0;i<footCount;i++){
            vec3 delta=wpos-contactFeet[i];
            delta.y*=1.37;
            dist=min(dist,dot(delta,delta));
          }
          float shade=1.-sqrt(dist)/footRadius;
          col*=1.-.88*shade*shade;
        }
      #ifdef GROUND_LIGHT
        vec2 relief=texture2D(horizon,wpos.xz*groundScale+.5).rg;
        float gap=wpos.y-(relief.g*10.-6.);
        float cover=1.-smoothstep(.046,.436,gap);
        float buried=1.-smoothstep(-.426,-.067,gap);
        float occluded=clamp(1.34*cover*relief.r+.558*buried,0.,.823);
        col*=1.-occluded*vec3(.943,.877,.774);
      #endif
      col=mix(col,fogTint*lightLevel*mix(.25,1.,daylight)*adaptation,clamp(fog,0.,.99));
      gl_FragColor=vec4(col,alpha);
      #include <colorspace_fragment>
    }`
      : specimenFragment,
  })
}

export function plankton(ocean, rng) {
  const g = new T.BufferGeometry(),
    points = []
  for (let i = 0; i < 5800; i++) points.push(rng() * 48 - 24, rng() * 17 - 8.5, rng() * 48 - 24)
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const mat = new T.ShaderMaterial({
    uniforms: ocean,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    vertexShader: `
    uniform float time,deep,current,dpr,tide,lampMix;
    varying float opacity;
    void main(){
      vec3 p=position;
      // Tile the existing drifting volume around the eye. Wrap only
      // beyond the fade distance so particles stay fixed in world space.
      p.x+=tide*.078;
      p.xz=cameraPosition.xz+mod(p.xz-cameraPosition.xz+24.,48.)-24.;
      p.y=mod(p.y+8.5+time*mix(.043,-.082,deep)+.14*sin(time*.45+p.x),17.)-8.5;
      p.z+=.34*sin(time*.21+p.y);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      float seed=fract(97.722*position.z);
      float r=seed*seed;
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(dpr*(1.4+23.*r/max(.1,-mv.z)),1.,19.);
      opacity=mix(.11,1.,lampMix)*smoothstep(.26,2.4,-mv.z)*smoothstep(-23.,-3.,mv.z)*(.19+.38*seed);
    }`,
    fragmentShader: `varying float opacity;
    void main(){
      float d=length(gl_PointCoord-.5);
      gl_FragColor=vec4(.69,.93,1.,opacity*(1.-smoothstep(.0,.5,d)));
    }`,
  })
  const pointsMesh = new T.Points(g, mat)
  pointsMesh.frustumCulled = false
  return pointsMesh
}
