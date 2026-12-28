import { ShaderMaterial, Vector4 } from 'three'
import { hinges, rims } from './jaws.js'
import { spines } from './swimming.js'
import { knotMap } from './knot.js'
import { species } from '../data.js'

// Coordinates of a patch of shell, skin or mantle inside each guide image.
// Only its local grain and small colour variations are sampled. Landmarks,
// contour, underlying colour, lighting and articulation all come from the mesh.
export function setSurface(material, id, source) {
  const u = material.uniforms
  u.studio = { value: 0 }
  const joint = hinges[id]
  if (joint) u.jaw.value.set(joint.hinge, joint.corner, joint.swing, joint.open)
  if (rims[id]) u.jaw.value.fromArray(rims[id])
  if (spines[id]) {
    const [root, tip, freq, exponent] = spines[id]
    u.swim.value.set(root, 1 / (root - tip), freq, exponent)
  }
  u.protraction.value = joint?.protraction || 0
  if (joint?.neck) u.neck.value.fromArray(joint.neck)
  if (id === 'hagfish') u.ribbons.value = knotMap()
  u.variation = { value: 0 }
  u.skin = { value: source }
  u.sampleWindow = { value: new Vector4(...(source.userData?.sampleWindow || species[id].patch)) }
  u.grainScale = { value: id === 'anomalocaris' ? 1.1 : id === 'dumbo' ? 0.79 : 1 }
}

// A different optical response for cuticle, bone, scales, fins, irises,
// transparent bells, photophores and diffraction along ciliary comb rows.
const optics = `
varying vec3 wpos,norm,pigment,local;
varying float surface;
varying vec2 param;
varying float ambientVisibility;
uniform sampler2D noiseTex,skin,occluders;
uniform mat4 worldToSun;
uniform vec2 cutEdge;
uniform vec4 sampleWindow,lureLight,pulseA,pulseB;
uniform float cycle;
uniform vec4 stroke;
uniform float focusRange,sectionView,studio,variation,grainScale,lightLevel,time,daylight,lampMix,alarm,shine,deep,fade,pose,shadowPass;
uniform vec3 fogTint;
float noise(vec2 p){return texture2D(noiseTex,p).r;}
float sat(float x){return clamp(x,0.,1.);}
float lum(vec3 x){return dot(x,vec3(.29,.57,.14));}
float gloss(float x,float p){return pow(sat(x),p);}

float attenuate(vec3 n,vec4 source){
    vec3 d=source.xyz-wpos;
    float ds=dot(d,d)+.0001;
    return source.w*(.14+.86*max(dot(n,d*inversesqrt(ds)),0.))*(1.-smoothstep(.04,7.8,ds))/(1.+2.25*ds);
}
float blockage(vec3 s,vec2 delta){
    float d=(s.z-texture2D(occluders,s.xy+delta).r)*36.;
    return smoothstep(.036,.112,d)*(1.-smoothstep(.8,4.,d));
}
float castShadow(){
    vec3 s=(worldToSun*vec4(wpos,1.)).xyz*.5+.5;
    if(max(abs(s.x-.5),abs(s.y-.5))>.492)return 0.;
    vec2 d=vec2(.00091,0.);
    return .2*(blockage(s,d)+blockage(s,-d)+blockage(s,d.yx)+blockage(s,-d.yx)+blockage(s,vec2(0.)));
}
`
export const specimenFragment = `${optics}
vec2 mirrorTile(vec2 uv){return abs(fract(.5*uv)*2.-1.);}
vec3 grain(vec2 pos){
    vec2 uv=sampleWindow.xy+(mirrorTile(pos)-.5)*sampleWindow.zw;
    uv.y=1.-uv.y;
    vec4 a=texture2D(skin,uv);
    vec4 b=textureLod(skin,uv,2.36);
    return clamp(a.rgb-b.rgb,vec3(-.161),vec3(.227))*smoothstep(.54,.94,min(a.a,b.a));
}
// Staggered rows of scales. ridges and the hollow beneath each lip are
// computed in body coordinates, so they move with the skin when the fish bends.
vec3 scales(vec2 uv){
    vec2 p=uv;
    float r=floor(p.y);
    p.x+=mod(r,2.)*.5;
    vec2 a=fract(p)-.5;
    float s=fract(p.x+.36*a.y*a.y*4.);
    float line=1.-smoothstep(0.,.095,min(s,1.-s));
    float hump=sin(s*3.14159)*max(.0,1.-3.9*a.y*a.y);
    float seed=noise(floor(p)/256.);
    return vec3(hump,line,seed);
}
vec3 compound(vec3 n){
    float bands=floor(param.x*33.);
    float sectors=max(1.,floor(63.*sin((bands+.5)*.09519978)+.5));
    vec2 f=param*vec2(33.,sectors);
    f.y+=mod(floor(f.x),2.)*.5;
    vec2 g=fract(f)-.5;
    float d=max(abs(g.x)*.882+abs(g.y)*.5,abs(g.y));
    float facet=1.-smoothstep(.363,.536,d);
    return vec3(facet,g);
}
void main(){
    // A transparent closed carapace is one interface. Blending the
    // opposite wall first leaves diagonal facets when depth writes win.
    if((surface==41. || (surface==78. && sectionView<.5) || surface==43. || surface==72. || (surface==70. && sectionView<.5)) && !gl_FrontFacing)discard;
    if(sectionView>.5 && (((surface==30.||surface==53.||surface==70.) && local.z>0.) || surface==35. || surface==43.))discard;
    if(sectionView>.5 && pose==41. && local.z>0.){
      if (surface==78. && local.x<1.674)discard;
      if (surface==80. || (surface==79. && local.z>.18))discard;
    }
    if(cutEdge.y*(local.x-cutEdge.x)<0.)discard;
    if(shadowPass>.5){
      if(fade<.32 || surface==43.)discard;
      gl_FragColor=vec4(1.);
      return;
    }
    if(fade<.999&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))))>fade)discard;
    vec3 E=cameraPosition-wpos;
    float d=max(.001,length(E));
    E/=d;
    vec3 N=normalize(norm);
    if(dot(N,E)<0.)N=-N;
    vec3 flatNormal=N;
    float k=floor(surface+.5);
    bool cutSurface=sectionView>.5 && ((k>=31. && k<=33.) || k==37. || k==36. || k==55.);
    if(k==83.||k==84.)k=11.;
    if(k==78.)k=41.;
    if(k==82.)k=11.;
    if(k==70.||k==72.)k=41.;
    if(k==71.)k=11.;
    if(k==76.||k==77.)k=1.;
    if(k==31.)k=12.;
    if(k==67.)k=56.;
    if(k==66. || k==68.)k=11.;
    if(k==63.)k=59.;
    if(k==62. || k==64.)k=11.;
    if(k==57.||k==58.)k=1.;
    if(k==37. || k==55. || k==54.)k=11.;
    if(k==53.)k=8.;
    bool glass=k==2.||k==14.;
    bool membrane=k==9.||k==15.||k==18.||k==20.;
    bool shell=k==8.||k==7.||k==25.;
    bool chrome=k==65.||k==60.||k==61.||k==10.||k==26.||k==28.||k==39.||k==46.;
    bool soft=k==11.||k==4.||k==17.||k==21.||k==41.||k==43.;
    bool emissive=k==3.;
    bool chitin=k==1.||shell;
    vec3 base=pigment*(1.+variation*vec3(1.48,.758,-.57));
    vec3 P=local;
    vec2 p=P.xy+vec2(.413,-.781)*P.z;
    float wide=noise(p*.024);
    float medium=noise(vec2(p.y-.34*p.x,p.x)*.132);
    float fine=noise(p*.535+vec2(.3,.6));
    float fleck=noise(vec2(p.x-.74*p.y,.61*p.x+p.y)*.839);
    vec2 baseUV=vec2(P.x*1.16+.34*P.y+.27*P.z,P.y*1.53+.91*P.z-.16*P.x);
    vec2 warp=vec2(wide-.5,noise(p*.017+1.26)-.5);
    // Rotate the layers independently. Warp them by a different noise
    // frequency so the natural grain does not repeat in an obvious grid.
    vec2 woven=baseUV+.235*warp+variation*2.8;
    vec2 grainA=mat2(1.21,-.57,.57,1.21)*woven;
    vec2 grainB=mat2(.357,1.91,-1.91,.357)*(baseUV.yx-.213*warp)+vec2(.17,.403);
    vec3 marks=grain(grainA*grainScale)*.817+grain(grainB*grainScale)*.69;
    float grainValue=lum(marks);
    float detail=clamp(grainValue*3.31+(fine-.5)*.31+(medium-.5)*.43,-.79,1.69);
    float surfaceDetail=glass||k==44.?.018:k==39.?.412:soft?.574:membrane?.78:k==12.?.43:1.;
    float relief=(grainValue*2.21+(fine-.5)*.298+(medium-.5)*.29+.112*fleck)*surfaceDetail;
    float glimmer=0.;
    base*=max(.119,1.+surfaceDetail*(detail+.392*(wide-.5)));
    base*=clamp(1.+(marks-vec3(grainValue))*2.76,vec3(.68),vec3(1.51));
    if(k==7.||k==8.){
      float pore=smoothstep(.68,.91,medium)*smoothstep(.45,.81,fine);
      base*=1.-.63*pore;
      relief+=.31*(medium-.5)-pore*.48;
    }
    if(k==39.){
      // Longitudinal silver ridges break up the reflection as the body
      // rolls. Reflective platelets have an angle-sensitive colour shift.
      float line=local.y*33.-local.x*1.31+.361*wide;
      float ridge=.5+.5*cos(6.283185*line);
      float mask=1.-smoothstep(.269,.76,fwidth(line));
      base*=1.+.226*(ridge-.479)*mask;
      base*=1.-.64*smoothstep(.715,.847,medium)*smoothstep(.374,.72,fine);
      glimmer=.436*ridge*mask+.271*medium;
      relief+=.092*ridge*mask;
    }
    if(k==40.){
      float rays=sin(348.*local.x+17.16*local.y);
      float contrast=1.-smoothstep(.861,3.2,fwidth(local.x)*348.);
      base*=1.+.193*rays*contrast;
      relief+=.114*rays*contrast;
    }
    if(k==69.){
      float pores=smoothstep(.668,.812,.612*fine+.388*medium);
      base*=vec3(1.,.858,1.068)*(1.047-.38*pores);
      relief=.046*relief+.013*cos(68.*P.x)+.029*pores;
      glimmer=.142+.27*fine;
    }
    if(k==65.) {
      vec2 sc=vec2(P.x*21.12+P.y*1.98,cos(param.y*6.283)*11.89);
      vec3 rows=scales(sc);
      float mask=(1.-smoothstep(.344,.978,max(fwidth(sc.x),fwidth(sc.y))))*(1.-smoothstep(1.09,1.79,P.x));
      base*=1.+mask*(.351*rows.x-.446*rows.y+.751*(rows.z-.5));
      base*=.947+.402*smoothstep(.717,.884,.571*medium+.429*fleck);
      relief+=mask*(.281*rows.x-.54*rows.y);
      glimmer=mask*.43*rows.z*rows.x+.06;
    }
    if(k==60. || k==61.) {
      float line=k==60.?param.x*337.+.84*sin(param.y*12.56)+.21*wide:param.x*21.+.279*medium;
      float rings=.5+.5*cos(6.283*line);
      rings*=1.-smoothstep(.126,.69,fwidth(line));
      float pyrite=smoothstep(.664,.92,.157*medium+.381*fine+.462*fleck);
      vec3 rust=vec3(.321,.158,.058)*pyrite;
      base=base*(.62+.57*rings)+rust*.833;
      relief+=.241*rings+.312*pyrite;
      glimmer=.15+.429*rings+.763*pyrite;
    }
    if(surface==53.) {
      float discoloration=smoothstep(.699,.821,.587*medium+.21*fine+.203*wide);
      float seam=1.-smoothstep(0.,.171,abs(sin(58.*P.y+.367*fine+2.63*wide)));
      float mask=1.-smoothstep(.32,.81,19.*fwidth(P.y));
      base*=mix(vec3(1.),vec3(.713,.374,.166),(discoloration+.41*seam*mask));
      relief+=.11*seam*mask;
    }
    if(k==59.) {
      float bristle=cos(param.y*6.283);
      relief+=.073*bristle;
      base*=vec3(1.12,1.124,1.107)*(.91+.25*param.x);
    }
    if(k==56.) {
      float corrugation=cos((P.y-.19*length(P.xz))*167.);
      relief+=.105*corrugation;
      base*=vec3(1.34,.65,.67)*(1.03+.133*corrugation);
    }
    if(k==52.) {
      // Silver-violet skin over oblique bands of muscle.
      float bands=cos(32.*P.x+4.*sin(7.18*P.y)+.44*medium);
      float spots=smoothstep(.744,.943,medium*.681+fine*.319);
      base*=vec3(.942,.941,.988)*(1.+.097*bands-.297*spots);
      base+=vec3(.071,.162,.239)*smoothstep(.0,.332,P.y);
      glimmer=.137*medium+.049*bands;
      relief+=.086*bands;
    }
    if(k==50.||k==51.){
      float u=k==50.?param.x:cos(6.28319*param.y);
      float v=k==50.?cos(6.28319*param.y):param.x;
      vec2 detail=vec2(v+.06*medium,.42*u);
      float tissue=noise(detail*vec2(.153,.086));
      float vein=smoothstep(.601,.75,.37*fine+.63*tissue);
      base*=vec3(1.21,.894,.931)*(.762+.537*tissue+.374*vein);
      relief+=.118*tissue+.162*vein;
    }
    if(k==48. || k==49.){
      float line=param.x*13.11+3.76*abs(param.y-.5)+wide*.44;
      float fold=sin(line*6.28319);
      float mask=sin(param.x*3.141592)*smoothstep(.0,.18,abs(param.y-.5));
      base*=1.+.379*fold*mask;
      relief+=.216*mask*fold;
    }
    if(k==46.){
      // Stacks of reflective guanine platelets lie in broken vertical
      // bands along the flank of the hatchetfish.
      float line=P.x*3.714-P.y*.546+.11*medium+.117*wide;
      float edge=abs(fract(line)-.5);
      float mask=1.-smoothstep(.29,.65,fwidth(line));
      float facet=1.-smoothstep(.417,.498,edge);
      float seed=noise(vec2(floor(line)/33.,P.y*.015));
      base*=1.+(seed-.5)*.58+.571*(facet-.917)*mask;
      base*=mix(vec3(.766,.849,1.04),vec3(1.056,1.027,.971),seed);
      relief+=mask*(.153*facet+.179*seed);
      glimmer=mask*seed*.674;
    }
    if(k==38.){
      // Disruptive markings extend across the body and broad fins.
      vec2 sand=P.xz*.081+P.y*.037+.015*warp;
      float cloud=.63*noise(sand)+.37*noise(sand*2.67);
      float flecks=smoothstep(.624,.8,.61*medium+.39*fine);
      float band=smoothstep(.192,.82,cloud+fine*.314-.139);
      vec3 tones=mix(vec3(.039,.023,.021),vec3(.932,.597,.279),band);
      float mask=smoothstep(-.139,.036,P.y);
      base=mix(base,base*tones*1.98,.831*mask);
      base=mix(base,vec3(.92,.662,.397),.861*flecks*mask);
      relief+=mask*(.272*cloud+.281*flecks);
    }
    if(k==34.){
      // Small fields of brown chromatophores lie over a pearly mantle.
      vec2 st=vec2(P.x+P.z*.527,P.y-.648*P.z)*36.82+.371*warp;
      vec2 cell=floor(st);
      float seed=noise(cell/127.);
      vec2 c=fract(st)-.5+.35*(vec2(seed,noise(cell/67.))-.5);
      float size=.061+seed*.247;
      float spot=1.-smoothstep(.62*size,size,length(c));
      spot*=1.-smoothstep(.49,1.,max(fwidth(st.x),fwidth(st.y)));
      base=mix(base,vec3(.109,.023,.019),.846*spot);
      base+=vec3(.531,.761,1.)*smoothstep(.683,.921,medium)*smoothstep(.5,.971,fine);
      relief+=.063*spot;
    }
    if(k==19.){
      vec2 uv=vec2(local.x*7.72,atan(local.y,local.z)*4.13)+warp*.36;
      vec2 cell=floor(uv);
      float seed=noise(cell/97.);
      float center=length(fract(uv)-vec2(.18+seed*.61,.47+.29*sin(seed*43.)));
      float spots=1.-smoothstep(.018,.039+seed*.083,center);
      spots+=smoothstep(.82,.97,.7*medium+.3*fine)*.56;
      float m=sat(spots*1.27);
      base=mix(base*vec3(.96,.862,.724),vec3(1.02,.502,.157),m);
      relief+=m*.19;
    }
    if(k==28.){
      // Oblique interlocking rows split the flank into rhombic plates.
      // The two coordinates complete whole turns at the dorsal seam.
      float row=param.y*13.;
      float arc=P.x*8.36+.18*cos(param.y*6.28318);
      vec2 sc=vec2(arc+row,arc-row)+warp*.046;
      float seed=noise((floor(sc)+vec2(39.,67.))/120.);
      vec2 q=fract(sc);
      vec2 edge=min(q,1.-q);
      float groove=1.-smoothstep(.005,.079,min(edge.x,edge.y));
      float bevel=smoothstep(.02,.088,min(q.x,q.y))*(1.-smoothstep(.098,.27,min(q.x,q.y)));
      float mask=(1.-smoothstep(.32,.74,max(fwidth(sc.x),fwidth(sc.y))))*(1.-smoothstep(.729,1.122,P.x));
      float dome=sin(q.x*3.14159)*sin(q.y*3.14159);
      base*=1.+mask*(.22*dome+.365*bevel-.76*groove+.864*(seed-.5));
      base*=mix(vec3(1.),mix(vec3(.82,.91,1.),vec3(1.17,1.115,.85),seed),mask);
      glimmer=mask*(.6*bevel+.29*dome)*seed;
      relief+=mask*(.4*dome+.203*bevel-.36*groove);
    }
    if(k==29.){
      // Broken blue markings on the copper-coloured dorsum and fins.
      vec2 st=vec2(P.x+.352*P.z,P.y+.76*P.z)*18.83+warp*.864;
      vec2 cell=floor(st);
      vec2 center=fract(st)-.5+vec2(noise(cell/53.),noise((cell+23.3)/62.))*.359-.18;
      float d=length(center);
      float dotSize=.063+.263*noise(cell/64.);
      float flecks=smoothstep(.34,.663,wide*.513+medium*.487);
      float spot=(1.-smoothstep(.7*dotSize,dotSize,d))*flecks*smoothstep(-.532,-.02,P.y);
      spot*=1.-smoothstep(.49,1.1,max(fwidth(st.x),fwidth(st.y)));
      base=mix(base,vec3(.058,.168,.347),spot);
      relief+=.29*spot+.147*(medium-.5);
      glimmer=.55*spot;
    }
    if(k==26.){
      // Sloping scale rows wrap the flanks of the jawless swimmer.
      float height=cos(param.y*6.283185);
      float line=(P.x-.502*P.y)*7.61+.08*height*height;
      float mask=(1.-smoothstep(.18,.59,fwidth(line)))*(1.-smoothstep(.986,1.13,P.x));
      float shoulder=fract(line);
      float lip=1.-smoothstep(0.,.126,min(shoulder,1.-shoulder));
      float ridge=sin(shoulder*3.141593);
      float seed=noise(vec2(floor(line),floor(height*9.))/73.);
      base*=1.+mask*(.223*ridge-.792*lip+.632*(seed-.5));
      base*=mix(vec3(1.),mix(vec3(.641,.88,1.16),vec3(1.36,1.12,.77),shoulder),mask);
      relief+=(ridge*.281-lip*.343)*mask;
      glimmer=mask*seed*ridge;
    }
    if(k==27.){
      vec2 p=P.xz*43.+P.y*vec2(23.,36.)+.25*warp;
      p+=.44*vec2(medium,fine);
      if(pose==21.)p*=1.47;
      vec2 cell=floor(p);
      float seed=noise(cell/103.);
      float crown=max(0.,1.-length(fract(p)-.5)*2.);
      float mask=1.-smoothstep(.39,1.2,max(fwidth(p.x),fwidth(p.y)));
      base*=1.+mask*((seed-.41)*1.65+crown*.625);
      relief+=crown*.54*mask;
      glimmer=crown*seed*mask*.693;
    }
    if(k==10.){
      vec2 sc=vec2(P.x*10.18,cos(param.y*6.283185)*3.75);
      vec3 ridge=scales(sc+vec2(.062,.049)*warp);
      float mask=1.-smoothstep(.24,.82,max(fwidth(sc.x),fwidth(sc.y)));
      base*=1.+(.926*(ridge.z-.5)+.357*ridge.x-.612*ridge.y)*mask;
      base*=mix(vec3(.84,1.,1.12),vec3(1.22,1.03,.84),ridge.z);
      relief+=(ridge.x*.77-ridge.y*.26)*mask;
      glimmer=ridge.x*ridge.z*mask*.638;
    }
    if(membrane){
      float lines=k==9.?22.:k==15.?31.:51.;
      float chord=.5+.5*cos(param.y*6.283185);
      float ray=k==20.?28.*param.x+1.6*chord*(param.x*2.-1.):lines*chord;
      float r=.5+.5*cos(6.283185*ray+.5*sin(param.x*5.));
      float vein=pow(r,5.);
      base*=.86+.37*vein;
      relief+=.19*vein;
    }
    if(k==15.){
      float bar=exp(-pow(abs(param.x-.538),2.)*86.);
      float amber=1.-smoothstep(.68,1.,param.x);
      base*=mix(vec3(1.23,1.06,.894),vec3(1.09,.689,.41),amber*.82);
      base*=1.-bar*.61;
    }
    if(k==21.){
      float line=abs(fract((P.x-abs(cos(param.y*6.28))*.14)*6.711+.22)-.5);
      float myomere=1.-smoothstep(.03,.29,line);
      base+=vec3(.34,.17,.11)*myomere;
      relief+=.22*myomere;
    }
    if(k==11.){
      base*=vec3(1.,.947,.978);
      float chromatophore=smoothstep(.72,.97,medium*.72+fine*.28);
      base*=vec3(1.,1.-.5*chromatophore,1.-.37*chromatophore);
      base*=1.-.31*chromatophore;
    }
    if(k==13.){
      float ray=noise(vec2(param.y*.71,.3));
      base*=(.418+1.246*ray)*(.79-.344*sin(6.283185*param.y));
      relief=.14*ray;
    }
    vec3 dx=dFdx(wpos),dy=dFdy(wpos);
    vec3 a=cross(dy,N),b=cross(N,dx);
    float det=dot(dx,a);
    float area=length(dFdx(local))+length(dFdy(local));
    float bump=(chitin?.0051:chrome?.0049:.0039)*(length(dx)+length(dy))/max(.0001,area);
    vec3 gradient=(a*dFdx(relief)+b*dFdy(relief))*sign(det)/max(abs(det),1e-10);
    N=normalize(N-gradient*bump/(1.+length(gradient)*bump*.66));
    vec3 sun=normalize(vec3(.32,1.,-.24));
    vec3 fill=normalize(vec3(-.65,.34,.82));
    vec3 back=normalize(vec3(-.48,.58,-.71));
    float incidence=dot(N,sun);
    float wrap=sat((incidence+.16)*.86);
    float facing=sat(dot(N,E));
    float edge=pow(1.-facing,2.66);
    float up=flatNormal.y*.5+.5;
    float ao=mix(.089,1.,pow(sat(ambientVisibility),1.92));
    if(surface==64.)ao=.528+.472*ao;
    if(k==59.)ao=.671+.329*ao;
    if(cutSurface)ao=surface==36.?.237+.763*ao:.831+.169*ao;
    else if(pose==23. && surface==37.)ao=max(.47,ao);
    float shade=castShadow();
    float direct=1.-shade*.74;
    vec3 H=normalize(E+sun);
    vec3 R=reflect(-E,N);
    float NdotH=sat(dot(H,N));

    float transmission=membrane?(k==15.?.72:.20):soft?.42:k==12.?.36:.07;
    float bounce=pow(sat(-incidence),1.24)*transmission;
    float t=time*.016;
    float caustic=0.;
    if(deep<.5){
      vec2 sea=wpos.xz*.022+wpos.y*.008;
      float wave=abs(noise(sea+vec2(.1*t,0.))+noise(sea*.734-vec2(0.,t*.14))-1.);
      caustic=gloss(1.-wave,14.)*daylight;
    }
    vec3 sky=mix(vec3(.097,.107,.114),vec3(.351,.457,.526),up);
    vec3 ambient=base*(sky+vec3(.32,.29,.23)*sat(dot(N,fill)))*ao;
    vec3 sunlit=base*vec3(1.25,1.12,.99)*wrap*(.86+caustic*.55);
    vec3 tissue=base*vec3(1.28,.74,.42)*(bounce+edge*transmission*.36);
    float glossiness=chrome?.98:chitin?.91:membrane?.25:soft?.61:.76;
    float roughness=sat(.56-.36*glossiness-.24*detail);
    float harshness=43.+179.*(1.-roughness);
    float spec=(gloss(NdotH,harshness)*.96+gloss(NdotH,38.)*.074)*glossiness;
    float fresnel=.039+.91*pow(1.-facing,4.);
    float reflection=gloss(R.y,5.)*(.26+.74*noise(R.xz*.05+vec2(t*.32,t*.07)));
    float highlights=gloss(dot(R,back),19.)*(.32+.41*glossiness);
    float halo=gloss(dot(N,normalize(vec3(-.19,1.,-.39))),2.);
    float crest=pow(1.-sat(dot(flatNormal,E)),2.1)*smoothstep(.45,.91,up);
    vec3 rim=vec3(.036,.88,1.18)*(crest*.62+highlights*.41+halo*edge*.22)*(membrane?.36:1.);
    vec3 wet=vec3(.79,.936,1.)*(spec+reflection*(.091+fresnel*.59)+glimmer*(.24*up+spec*.9));
    float lobe=gloss(dot(R,normalize(vec3(-.32,.64,.7))),44.);
    float flecks=gloss(sat(fine*.23+medium*.25+detail*.29+.25),3.);
    wet+=vec3(.88,.91,1.)*glossiness*(lobe*.137+flecks*(.044+.436*max(0.,N.y)));
    // Reflections of the water surface across a wet film follow the
    // local tangent rather than remaining fixed in screen space.
    float strip=gloss(dot(R,normalize(vec3(.42,.86,.33))),88.);
    float overcast=gloss(sat(R.y*.894+.134),4.);
    float broken=smoothstep(.52,.854,noise(R.xz*.025+warp*.006+t*.003));
    wet+=(vec3(.469,.716,.844)*overcast*(.067+.137*broken)+vec3(.897,.959,1.)*strip*.391)*glossiness;
    if(chrome){
      float glint=gloss(sat(.747*R.y+.423+.167*(fine-.5)),13.);
      wet+=vec3(.613,.732,.907)*glint*(.074+glimmer*.847);
    }
    if(k==39.){
      vec3 spectrum=.5+.5*cos(vec3(0.,2.24,4.39)+4.471*wide+2.177*medium+facing*11.+local.y*4.62);
      ambient*=.72+.38*spectrum;
      wet+=spectrum*(.031+.21*reflection+.124*edge)*(.47+up);
    }
    if(k==60.||k==61.){
      rim*=vec3(.21,.055,.071);
      wet*=vec3(.747,.649,.573);
      float luster=gloss(dot(R,normalize(vec3(-.166,.592,.669))),106.);
      wet+=vec3(.93,.902,.871)*luster*.76;
    }
    if(k==40.) wet*=.34;
    if(k==25.){
      // Tinted, ridged sclerites. The coloured highlight crosses the
      // ridges as the camera or the animal turns.
      vec3 spectrum=.5+.5*cos(vec3(.2,2.22,4.1)+facing*9.4+param.x*3.36+fine);
      float ridge=.5+.5*cos(22.*cos(6.283185*param.y)+.95*sin(6.*param.x));
      wet+=spectrum*(.034+.148*ridge)*(.55+halo+edge);
    }
    if(k==15.)wet*=.293;
    if(soft)wet*=.717;
    vec3 col=ambient+(sunlit+tissue+rim+wet)*direct*(.175+.825*ao);
    if(k==15.){
      float border=pow(1.-abs(sin(6.283185*param.y)),2.);
      col+=vec3(.19,.095,.029)*(border+.22)*(.041+.71*pow(param.x,4.));
    }
    if(k==21.)col+=vec3(.027,.071,.084)*(.5+.5*up);
    float alpha=1.;
    if(glass){
      float irisEdge=gloss(1.-facing,2.45);
      float point=gloss(dot(R,normalize(vec3(.46,.56,.66))),101.);
      point+=gloss(dot(R,normalize(E+vec3(-.27,.62,.021))),127.)*1.22;
      float band=smoothstep(.28,.892,R.y);
      float extra=0.;
      if(k==14.){
        vec3 cells=compound(N);
        base*=.54+.593*cells.x;
        extra=.011*cells.x*(.23+up)+.006*sat(fine);
        band*=.172+.324*cells.x;
        point*=cells.x*.79+.48;
      }
      col=base*(.256+.649*up)+vec3(.09,.32,.39)*irisEdge*(k==14.?.26:.56);
      col+=vec3(.51,.83,.91)*(band*(.11+.16*noise(R.xz*.014))+point*.893+.27*spec);
      col+=vec3(1.,.75,.61)*extra;
      col*=.52+.48*ao;
    }
    if(!glass){
      float contrast=chitin?.136:soft?.057:.086;
      col=pow(max(col,vec3(0.)),vec3(1.+contrast))*vec3(1.02,1.005,1.);
      col=col/(1.+max(vec3(0.),col-.58)*.58);
    }
    vec3 lamp=mix(vec3(.005,.019,.063),vec3(1.),lampMix);
    vec3 daylightColor=mix(vec3(.22,.39,.71),vec3(1.),daylight);
    if(focusRange>0. && !glass){
      float fill=1.-smoothstep(.13,.55,abs(d/focusRange-1.));
      col+=fill*base*(.046+.118*facing)*(.58+.42*ao);
    }
    col*=lightLevel*daylightColor*lamp*mix(1.,.87,deep);
    if(deep>.5){
      if(lureLight.w>.001)col+=vec3(.037,.309,.367)*attenuate(N,lureLight)*ao;
      if(pulseA.w>.001)col+=vec3(.048,.31,.96)*(attenuate(N,pulseA)+attenuate(N,pulseB));
    }
    if(k==24.)col=base*vec3(.661,.39,.37)*(.32+.68*ao)*lamp*lightLevel;
    if(k==23.){
      float r=param.x;
      float dots=exp(-r*r*9.7);
      col=col*vec3(.09,.025,.062)+vec3(.027,1.78,2.45)*(dots*.75+.14*(1.-r))*(shine+.16)+vec3(.91,.96,1.)*exp(-r*r*39.)*min(1.,shine+.12);
    }
    if(k==41.){
      col+=vec3(.249,.329,.354)*edge*lamp+base*.26*lamp;
      float freckles=smoothstep(.748,.875,.633*fine+.367*medium);
      col*=1.-vec3(.39,.75,.81)*freckles;
      if(surface==70.){
        float fold=sin(12.58*local.x+.891*medium+1.79*local.y);
        col+=lamp*vec3(.072,.047,.033)*(.6+fold*fold);
        col+=.19*base;
      }
      alpha=clamp(.438+.38*edge+.096*fine+.353*freckles,.181,.96);
    }
    if(pose==42.) {
      float spots=smoothstep(.643,.879,.493*medium+.507*fine);
      col+=lamp*(base*(.311+.217*spots)+vec3(.098,.064,.093)+wet*.292);
    }
    if(pose==41.){
      if(surface==78.){
        float head=smoothstep(1.73,2.21,local.x);
        col=col*vec3(.926,.834,.843)+vec3(.186,.135,.161)*lamp+wet*.31*lamp;
        alpha=clamp(.644+.303*edge+.129*fine+.102*medium+.323*head,.424,1.);
      }else if(surface==79.||surface==80.){
        float blade=surface==80.?.801:.682;
        col+=lamp*(base*vec3(.251,.241,.26)+wet*.22);
        alpha=clamp(blade+.168*edge+.071*medium,.441,.972);
      }else if(surface==55. && !cutSurface){
        col+=lamp*base*.348;
      }
    }
    if(pose==40.){
      col+=base*.19*lamp+vec3(.105,.066,.062)*lamp;
      if(surface==77.){
        col+=vec3(.17,.094,.061)*lamp;
        alpha=.728+.263*edge;
      }
      if(surface==76.){
        col+=wet*.33*lamp;
        alpha=clamp(.784+.161*edge+.137*medium,.64,1.);
      }
    }
    if(pose==39. && k==39.)col*=vec3(.528,.447,.482);
    if(pose==38.&&!glass){
      col=col*vec3(1.248,.961,.736)+vec3(.149,.041,.013)*(.437+.621*ao)*lamp;
    }
    if(pose==37.){
      if(surface==70.||surface==72.){
        col+=vec3(.223,.051,.067)*lamp;
        alpha=sectionView>.5?1.:clamp(alpha*1.27+.097,.52,1.);
      }else if(surface==71.||surface==11.){
        col+=vec3(.262,.102,.092)*lamp;
        alpha=.975+.025*edge;
      }else if(surface==55. && !cutSurface)col+=vec3(.14,.013,.029)*lamp;
    }
    if(k==50. || k==51.){
      col+=vec3(.184,.028,.029)*lamp*(edge+.143)*(.61+medium);
      alpha=clamp((k==50.?.774:.914)+.17*edge+.069*medium,.62,1.);
    }
    if(k==47.){
      col+=vec3(1.76,1.32,.087)*alarm*(.541+.459*facing);
    }
    if(k==59.) {
      col=mix(col,.531*pigment*lightLevel*lamp*(.87+.71*param.x),.66);
    }
    if(k==45.){
      float cone=.473+.527*sat(-E.y+.237);
      col=pigment*vec3(.69,1.15,1.43)*(.061+1.61*shine)*cone*(.51+.49*facing);
    }
    if(k==44.){
      vec3 green=base*vec3(1.22,1.26,.76);
      float spot=gloss(dot(R,normalize(vec3(.37,.67,.63))),107.);
      col=(green*(.483+.417*up)+vec3(.76,1.,.93)*(spot*1.62+.87*spec+strip*.86+.326*reflection)+
         vec3(.157,.31,.09)*edge)*lamp*lightLevel;
    }
    if(k==43.){
      // A smooth, clear envelope. Two narrow softbox reflections skim
      // the outer surface without bleaching the structures underneath it.
      vec3 band=.5+.5*cos(vec3(1.,3.4,5.7)+6.4*facing+.93*medium);
      float glint=gloss(dot(R,normalize(vec3(.24,.7,.642))),69.)+spec+.46*strip;
      col=col*.78+(.22+.21*band)*lamp*(.319+edge)+vec3(.84,.962,1.)*glint*lamp;
      alpha=clamp(.242+.53*edge+.56*glint+.132*medium,.09,.978);
      if(pose==31.) {
        vec2 cells=param*vec2(37.,41.);
        vec2 seed=floor(cells);
        vec2 jitter=vec2(noise(seed/66.),noise(seed/113.));
        float r=length(fract(cells)-.5+(jitter-.5)*.63);
        float spots=1.-smoothstep(.027,.089+.083*alarm+.052*jitter.x,r);
        spots*=smoothstep(.45,.59,jitter.y)*(1.-smoothstep(.51,1.,fwidth(cells.y)));
        col=mix(col,vec3(.49,.124,.053)*lamp,spots*.93);
        alpha=clamp(alpha+.18*alarm+.614*spots,.18,1.);
      }
      if(pose==29.){col+=base*lamp*.22;alpha+=.09;}
    }
    if(k==42.){
      col=pigment*vec3(.72,1.36,1.62)*(.25+.87*shine)*(.21+.966*daylight)*(.32+.68*facing);
    }
    if(emissive)col=pigment*(1.4+shine*1.6);
    if(k==4.||k==17.){
      float iridescence=.5+.5*sin(param.y*75.398+1.7*sin(param.x*4.));
      col+=vec3(.054,.26,.34)*(.29+iridescence)*edge*lamp;
      col+=base*vec3(.96,.31,.24)*(.71+iridescence*.45)*lamp;
      col+=vec3(.039,.113,.142)*edge*(.714+medium)*lamp;
      alpha=clamp((k==17.?.226:.421)+.44*edge+.109*iridescence,.16,.954);
    }
    if(k==5.){
      // Phase follows this individual's ciliary stroke, including on seek.
      float beat=cycle*2.42+.46*sin(atan(local.x,local.z)*3.);
      float hue=param.x*173.+local.y*4.+beat*.71+facing*1.871+local.z*6.42;
      vec3 diffraction=.54+.46*cos(hue+vec3(.6,2.8,5.));
      float ripple=.5+.5*cos(param.x*41.1+beat);
      float bands=(.5+.5*cos(6.283185*param.x*69.+beat))*(.49+.36*ripple+.48*stroke.x);
      col=lamp*lightLevel*(.31+.71*facing)*(diffraction*(.122+1.216*bands)+vec3(.06,.17,.2)*bands);
    }
    if(k==6.){
      col+=base*vec3(.34,.28,.24)*lamp;
      float pulse=.5+.5*sin(atan(local.x,local.z)-time*3.);
      col=mix(col,vec3(.22,1.3,2.1),pow(pulse,5.)*alarm);
    }
    float fog=(1.-studio)*(1.-exp(-.122*max(0.,d-7.25)));
    col=mix(col,fogTint*lightLevel*mix(.23,1.,daylight)*lamp,clamp(fog,0.,.99));
    gl_FragColor=vec4(max(vec3(0.),col),alpha);
    #include <colorspace_fragment>
}`

// Many animals in a shoal cover only a few dozen screen pixels. Use the
// original rig and shared live uniforms, but integrate small markings into
// the pigment instead of sampling and differentiating four skin layers.
// This shader is only used for unfocused members of repeated groups.
const shoalFragment = `${optics}
void main(){
  if(cutEdge.y*(local.x-cutEdge.x)<0.)discard;
  if(surface==41. && !gl_FrontFacing)discard;
  if(shadowPass>.5){
    if(fade<.32)discard;
    gl_FragColor=vec4(1.);
    return;
  }
  if(fade<.999&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))))>fade)discard;
  vec3 eye=cameraPosition-wpos;
  float distanceToEye=max(.001,length(eye));
  vec3 E=eye/distanceToEye;
  vec3 N=normalize(norm);
  if(dot(N,E)<0.)N=-N;
  float facing=sat(dot(N,E));
  float edge=gloss(1.-facing,2.66);
  float up=N.y*.5+.5;
  float ao=.089+.911*ambientVisibility*ambientVisibility;
  float k=floor(surface+.5);
  float grain=noise(local.xy*.164+local.z*vec2(-.127,.079));
  vec3 lamp=mix(vec3(.005,.019,.063),vec3(1.),lampMix);
  vec3 day=mix(vec3(.22,.39,.71),vec3(1.),daylight);
  vec3 base=pigment*(1.+variation*vec3(1.48,.758,-.57))*(.812+.37*grain);
  vec3 sun=normalize(vec3(.32,1.,-.24));
  float wrap=sat((dot(N,sun)+.16)*.86);
  float fill=sat(dot(N,normalize(vec3(-.65,.34,.82))));
  vec3 ambient=mix(vec3(.097,.107,.114),vec3(.351,.457,.526),up)+vec3(.32,.29,.23)*fill;
  float spec=gloss(dot(N,normalize(E+sun)),97.);
  float rim=edge*smoothstep(.45,.91,up);
  vec3 wet=vec3(.82,.936,1.)*(spec*.81+.091*up*up*grain);
  if(k==10.||k==46.||k==26.||k==28.)wet+=vec3(.227,.31,.427)*up*up*grain;
  vec3 s=(worldToSun*vec4(wpos,1.)).xyz*.5+.5;
  float lit=1.-.58*blockage(s,vec2(0.));
  vec3 col=base*ambient*ao+lit*(.175+.825*ao)*(base*vec3(1.09,.97,.84)*wrap+wet+vec3(.026,.49,.78)*rim);
  float alpha=1.;
  if(k==14.||k==2.)col=base*(.26+.64*up)+vec3(.094,.216,.27)*edge+vec3(.9*spec);
  col=col/(1.+max(vec3(0.),col-.58)*.58);
  col*=day*lamp*lightLevel*mix(1.,.87,deep);
  if(lureLight.w>.001)col+=vec3(.037,.309,.367)*attenuate(N,lureLight)*ao;
  if(pulseA.w>.001)col+=vec3(.048,.31,.96)*(attenuate(N,pulseA)+attenuate(N,pulseB));
  if(pose==40.){
    col+=(base*.19+vec3(.105,.066,.062))*lamp;
    if(k==77.){
      col+=vec3(.17,.094,.061)*lamp;
      alpha=.728+.263*edge;
    }
    if(k==76.){
      col+=wet*.33*lamp;
      alpha=clamp(.85+.161*edge,.64,1.);
    }
  }
  if(k==41.){
    col+=vec3(.249,.329,.354)*edge*lamp+base*.26*lamp;
    alpha=clamp(.49+.38*edge,.181,.96);
  }
  if(k==23.){
    float r=param.x;
    col=col*vec3(.09,.025,.062)+vec3(.027,1.78,2.45)*(exp(-r*r*9.7)*.75+.14*(1.-r))*(shine+.16)+vec3(.91,.96,1.)*exp(-r*r*39.)*min(1.,shine+.12);
  }
  if(k==45.)col=pigment*vec3(.69,1.15,1.43)*(.061+1.61*shine)*(.473+.527*sat(-E.y+.237))*(.51+.49*facing);
  if(k==3.)col=pigment*(1.4+shine*1.6);
  float fog=1.-exp(-.122*max(0.,distanceToEye-7.25));
  col=mix(col,fogTint*lightLevel*mix(.23,1.,daylight)*lamp,min(fog,.99));
  gl_FragColor=vec4(max(vec3(0.),col),alpha);
  #include <colorspace_fragment>
}`

export function shoalSurface(full) {
  const { vertexShader, uniforms, side, transparent, forceSinglePass, vertexColors } = full
  return new ShaderMaterial({
    vertexShader,
    fragmentShader: shoalFragment,
    uniforms,
    side,
    transparent,
    forceSinglePass,
    vertexColors,
  })
}
