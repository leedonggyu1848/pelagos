// Start of the flexible trunk, tail end, radians per model unit and
// amplitude exponent. Narrow swimmers carry the bend further forward.
// A missing entry leaves rigid parts untouched by the axial wave.
export const spines = {
  anomalocaris: [0.84, -2.98, 1.93, 1.85],
  opabinia: [1.03, -2.85, 2.36, 1.71],
  aegirocassis: [0.82, -2.92, 1.72, 2.1],
  pikaia: [2.08, -2.6, 2.49, 1.29],
  conodont: [1.73, -2.44, 2.13, 1.42],
  saca: [-0.21, -2.83, 1.71, 1.69],
  birkenia: [1.11, -2.08, 2.11, 1.64],
  loganellia: [0.37, -2.12, 1.98, 1.84],
  dunkleo: [0.38, -2.88, 1.46, 1.97],
  shark: [1.23, -2.81, 1.43, 1.84],
  bothrio: [-0.41, -2.81, 1.91, 1.73],
  gogonasus: [0.71, -2.38, 1.97, 1.78],
  // A rigid anterior trunk carries the entire spine or brush.
  stethacanthus: [0.16, -2.52, 1.56, 1.87],
  falcatus: [0.21, -2.47, 1.73, 1.78],
  canobius: [1.01, -2.28, 1.83, 1.78],
  belantsea: [-0.24, -2.05, 1.71, 1.83],
  helicoprion: [0.59, -2.5, 1.49, 1.92],
  palaeoniscum: [1.03, -2.38, 1.91, 1.69],
  janassa: [-0.83, -2.41, 2.07, 1.62],
  angler: [-0.72, -2.93, 1.97, 1.87],
  viper: [0.93, -2.62, 1.88, 1.71],
  lantern: [1.07, -2.62, 1.72, 1.84],
  oarfish: [2.73, -3.79, 1.18, 1.39],
  barreleye: [-0.19, -2.41, 2.11, 1.78],
  hatchet: [0.14, -2.65, 2.03, 1.94],
  pelican: [0.21, -2.78, 2.08, 1.38],
  brotula: [1.18, -2.46, 2.13, 1.52],
  grenadier: [0.98, -2.97, 1.96, 1.43],
  snailfish: [0.82, -2.72, 2.01, 1.57],
}

// Position and normal use the same travelling wave. Turn the section
// with the tangent and shorten its projection along X as it bends.
export const axialWave = `
  if(swim.y>0. && local.x<swim.x && !walking){
    float along=clamp((swim.x-local.x)*swim.y,0.,1.);
    float tail=pow(along,swim.w);
    float power=mix(stroke.x,stroke.y,along);
    float amp=min(bend,1.13/swim.z)*(.093+1.039*power)*(1.-.43*stroke.z);
    float wave=cycle+swim.z*local.x;
    // The head turns first. Follow its tangent down the body, including
    // the derivative of the varying bank in the section normal.
    float jointLimit=min(.51,bend*.93);
    // Counterbend while bracing, then yield to the off-axis pull. The
    // fixed skull, tooth rows and grasping appendages keep their anchors.
    float preload=meal.x*(.42*sin(cycle*.29)+.38*turns.z);
    float front=.23*clamp(curve*.53,-1.,1.)+.77*turns.x+preload+.56*meal.y;
    float bank=mix(front,turns.y,along)*jointLimit;
    float lagSlope=(turns.y-front)*jointLimit*swim.y;
    float swing=amp*sin(wave)-bank;
    float slope=amp*swim.z*tail*cos(wave)-swing*swim.w*swim.y*tail/max(.001,along);
    if(along<1.)slope+=tail*lagSlope;
    float inv=inversesqrt(1.+slope*slope);
    float tilt=slope*inv;
    // Project the cross section onto the normal. Approximate the lost
    // axial length by integrating the squared wave envelope.
    float loss=amp*amp*swim.z*swim.z/(swim.y*(2.*swim.w+1.));
    p.x+=tail*tail*(.19*along*loss+.09*bank*bank)-local.z*tilt;
    p.z+=tail*swing+local.z*(inv-1.);
    p.y+=min(.052,amp*.15)*tail*sin(wave-.79);
    n.xz=mat2(inv,tilt,-tilt,inv)*n.xz;
  }
`

// The positive side of a +Y turn is the outside of the arc. Bases of
// fins and paddles have zero weight, including the rays along a blade.
export const appendageStroke = `
  vec3 appendageStroke(){
    float phase=cycle+joint.w;
    float outer=clamp(curve*sign(local.z),-1.,1.);
    float effort=.88+.34*drive;
    if(joint.w>64.){
      float brake=min(1., stroke.z+.63*activity.w);
      float trim=1.-stroke.x;
      vec3 paddle=joint.xyz*(.47+.48*trim+.22*outer)*sin(phase-80.+.32*outer);
      paddle.y+=abs(joint.z)*(.58*trim*cos(phase-80.)+.36*brake-.31*outer);
      paddle.x+=abs(joint.z)*(.93*brake-.51*stroke.x);
      paddle.z+=joint.z*(.49*brake-.28*stroke.x);
      return paddle;
    }else if((pose==2. || pose==3. || pose==11.) && joint.x<=0.){
      float rear=smoothstep(-.71,2.19,-local.x);
      float push=mix(stroke.x,stroke.y,rear);
      effort=(.19+1.23*push)*(.99+.24*outer);
      phase+=.28*outer;
    }else if(pose==11.){
      effort=.48+.29*stroke.x;
    }else if(pose==17. && kind==29.){
      effort=(.39+.92*stroke.x+.19*stroke.z)*(1.+.31*outer);
      phase+=.34*outer;
    }else if(pose==45.){
      // The blades on the head are rigid. Only legs and sensory
      // appendages are rigged and the last kick trails the catch.
      float rear=smoothstep(-.66,1.51,-local.x);
      float push=mix(stroke.x,stroke.y,rear);
      effort=(.22+1.05*push)*(1.+.19*outer);
      if(local.x>1.26)effort=.38+.69*stroke.y;
    }else if(pose==40.){
      float front=smoothstep(.08,1.12,local.x);
      float row=.21+1.07*stroke.y;
      float pick=.34+.67*max(stroke.z,bite);
      effort=mix(row,pick,front)*(1.+.18*outer);
      if(local.x>1.72)effort=.64+.38*stroke.x;
      vec3 legs=joint.xyz*effort*sin(phase+.17*outer);
      legs.x+=joint.x*front*(.67*stroke.z-.54*bite);
      return legs;
    }else if(pose==29.){
      // Keep in sync with the luminous droplets in gossamer.js.
      effort*=1.+.23*outer;
      phase+=.18*outer;
    }else if(pose==25. && kind==40.){
      effort=.69+.57*stroke.x;
    }else if(pose==4.){
      effort=local.y>.35?(.53+.78*stroke.x)*(1.+.21*outer):.58+.38*stroke.y;
    }else if(pose==5. || pose==48.){
      effort=.45+.49*stroke.y+.29*max(0.,-bite);
    }else if(pose==46.){
      // Cilia supply the impulse. The transparent body only breathes.
      effort=.23+.26*stroke.y;
    }else if(pose==9.){
      effort=.81+.54*stroke.y;
    }
    return joint.xyz*(effort*sin(phase));
  }
`

// Slide the pupil on the domed iris, reducing the displacement to zero
// at the socket. Adjacent mesh patches use the same weight at their seam.
// A narrow breathing band behind the facial bones lifts the operculum.
export const attentionPose = `
  if(joint.w>48. && joint.w<63. && (kind==2.||kind==13.)){
    float radius=(joint.w-48.)*.0625;
    float weight=kind==2.?1.:1.-smoothstep(0.,1.,uv.x);
    vec2 aim=vec2(-turns.z*sign(local.z),turns.w);
    vec2 shift=radius*.145*weight*aim*(1.-.91*activity.y);
    p.xy+=shift;
    p.z-=dot(n.xy,shift)*sign(n.z)/max(.62,abs(n.z));
  }
  if(swim.y>0. && !walking && max(meal.z,meal.w)>.001 && pose!=2. && pose!=3.){
    float throat=1.-smoothstep(.04,.66,abs(local.x-.96));
    float stomach=1.-smoothstep(.10,.87,abs(local.x-.04));
    float ventral=smoothstep(-.05,.27,-local.y);
    float stretch=ventral*(.106*meal.z*throat+.094*meal.w*stomach);
    p.y-=stretch;
    p.z*=1.+stretch*.91;
  }
  if(swim.y>0. && !walking && (pose==0.||pose==1.||pose==14.||pose==41.)){
    float gill=smoothstep(.39,1.11,local.x)*(1.-smoothstep(1.11,1.44,local.x));
    float pump=(.013+.012*sin(.73*cycle))*(1.-smoothstep(.14,.65,abs(bite)));
    pump+=activity.y*(.008+.008*sin(time*1.81));
    p.z*=1.+pump*gill;
    p.y-=pump*gill*.13*smoothstep(.0,.3,-local.y);
  }
`
