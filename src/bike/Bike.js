import * as THREE from "three";

const mat=(color,roughness=.85)=>new THREE.MeshStandardMaterial({color,roughness});
function tube(parent,a,b,r,material){
  const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),dir=new THREE.Vector3().subVectors(B,A);
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,dir.length(),8),material);
  mesh.position.copy(A).add(B).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
  mesh.castShadow=true;parent.add(mesh);return mesh;
}
function setBone(mesh,a,b){
  const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=new THREE.Vector3().subVectors(B,A);
  mesh.position.copy(A).add(B).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());
  mesh.scale.y=d.length()/mesh.userData.baseLength;
}

export function createBike(scene, groundHeight=()=>0) {
  const bike=new THREE.Group();scene.add(bike);
  const frame=mat(0x315c52,.45),dark=mat(0x202626,.65),rubber=mat(0x171b1c),metal=mat(0xb9c1bd,.35),saddleMat=mat(0x242b2a),riderMat=mat(0xd9a45b),skin=mat(0xb9825f);
  const rear=[0,.68,-.82],front=[0,.68,.92],crank=[0,.55,-.03],seat=[0,1.12,-.48],head=[0,1.08,.58];
  const steeringPivot=new THREE.Group();steeringPivot.position.set(0,1.08,.58);bike.add(steeringPivot);
  tube(bike,rear,seat,.045,frame);tube(bike,seat,crank,.045,frame);tube(bike,crank,rear,.045,frame);tube(bike,seat,head,.045,frame);tube(bike,head,crank,.045,frame);
  tube(steeringPivot,[0,0,0],[0,-.4,.34],.04,metal);tube(bike,seat,[0,1.5,-.52],.035,metal);
  tube(bike,[0,1.5,-.52],[-.34,1.5,-.52],.055,saddleMat);tube(steeringPivot,[0,0,0],[0,.34,0],.035,metal);
  tube(steeringPivot,[0,.34,0],[-.36,.34,0],.035,dark);tube(steeringPivot,[0,.34,0],[.36,.34,0],.035,dark);
  function wheel(z){
    const g=new THREE.Group();g.position.set(0,.68,z);
    const tor=new THREE.Mesh(new THREE.TorusGeometry(.52,.075,12,36),rubber);tor.rotation.y=Math.PI/2;tor.castShadow=true;g.add(tor);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(.45,.018,8,36),metal);rim.rotation.y=Math.PI/2;g.add(rim);
    for(let i=0;i<16;i++){const a=i*Math.PI/8,p1=[0,Math.sin(a)*.44,Math.cos(a)*.44],p2=[0,-Math.sin(a)*.44,-Math.cos(a)*.44];tube(g,p1,p2,.008,metal);}
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,.16,12),metal);hub.rotation.z=Math.PI/2;g.add(hub);bike.add(g);return g;
  }
  const rearWheel=wheel(-.82),frontWheel=wheel(.92);steeringPivot.add(frontWheel);frontWheel.position.set(0,-.4,.34);
  const crankArm=new THREE.Group();crankArm.position.set(0,.55,-.03);bike.add(crankArm);
  tube(crankArm,[0,0,0],[0,.28,.13],.025,metal);tube(crankArm,[0,0,0],[0,-.28,-.13],.025,metal);
  const pedal=new THREE.Mesh(new THREE.BoxGeometry(.22,.045,.08),dark);pedal.position.set(0,.3,.13);crankArm.add(pedal);
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.19,.48,4,8),riderMat);torso.position.set(0,1.55,-.05);torso.rotation.x=-.48;torso.castShadow=true;bike.add(torso);
  const headMesh=new THREE.Mesh(new THREE.SphereGeometry(.16,16,12),skin);headMesh.position.set(0,1.95,.12);headMesh.castShadow=true;bike.add(headMesh);
  const helmet=new THREE.Mesh(new THREE.SphereGeometry(.18,16,10,0,Math.PI*2,0,Math.PI/2),mat(0xe5e8df));helmet.position.set(0,2.04,.12);bike.add(helmet);
  tube(bike,[0,1.48,-.18],[0,.78,-.2],.075,dark);
  function sideDisc(z){
    const disc=new THREE.Mesh(new THREE.TorusGeometry(.235,.012,8,40),metal);disc.rotation.y=Math.PI/2;disc.position.set(.105,.68,z);bike.add(disc);
    const hubRing=new THREE.Mesh(new THREE.TorusGeometry(.075,.009,6,24),metal);hubRing.rotation.y=Math.PI/2;hubRing.position.set(.112,.68,z);bike.add(hubRing);
    const caliper=new THREE.Mesh(new THREE.BoxGeometry(.10,.16,.10),dark);caliper.position.set(.13,.91,z+.12);bike.add(caliper);
  }
  sideDisc(-.82);sideDisc(.92);
  const chainring=new THREE.Mesh(new THREE.TorusGeometry(.19,.018,8,36),metal);chainring.position.set(.105,.55,-.03);chainring.rotation.y=Math.PI/2;bike.add(chainring);
  const cassette=new THREE.Mesh(new THREE.TorusGeometry(.12,.018,8,28),metal);cassette.position.set(.11,.68,-.82);cassette.rotation.y=Math.PI/2;bike.add(cassette);
  tube(bike,[.12,.55,-.03],[.12,.68,-.82],.012,metal);tube(bike,[.12,.55,-.03],[.12,.68,-.82],.012,metal);
  const crankPedalL=new THREE.Mesh(new THREE.BoxGeometry(.24,.05,.09),dark);crankPedalL.position.set(-.13,-.30,-.13);crankArm.add(crankPedalL);
  const riderLegs=[];
  for(const s of [-1,1]){
    const shoulder=[s*.15,.60,-.56],elbow=[s*.27,.41,-.24],hand=[s*.34,.34,0];
    tube(steeringPivot,shoulder,elbow,.065,riderMat);tube(steeringPivot,elbow,hand,.052,riderMat);
    const glove=new THREE.Mesh(new THREE.SphereGeometry(.065,10,8),dark);glove.position.set(...hand);steeringPivot.add(glove);
    const sleeve=new THREE.Mesh(new THREE.SphereGeometry(.105,12,10),riderMat);sleeve.position.set(...shoulder);steeringPivot.add(sleeve);
    const hip=[s*.11,1.35,-.13],legGroup=new THREE.Group();legGroup.position.set(...hip);bike.add(legGroup);
    const upper=tube(legGroup,[0,0,0],[0,-.38,.12],.095,dark),lower=tube(legGroup,[0,-.38,.12],[0,-.70,.10],.065,dark);
    const shoe=new THREE.Mesh(new THREE.BoxGeometry(.13,.10,.24),dark);legGroup.add(shoe);
    riderLegs.push({group:legGroup,side:s,upper,lower,shoe});
  }
  riderLegs.forEach(leg=>{leg.upper.userData.baseLength=leg.upper.geometry.parameters.height;leg.lower.userData.baseLength=leg.lower.geometry.parameters.height;});
  const reflectorMat=new THREE.MeshStandardMaterial({color:0xffd36a,emissive:0x553000});
  const frontReflector=new THREE.Mesh(new THREE.BoxGeometry(.10,.07,.04),reflectorMat);frontReflector.position.set(0,1.36,.70);bike.add(frontReflector);
  const rearLight=new THREE.Mesh(new THREE.BoxGeometry(.10,.07,.05),new THREE.MeshStandardMaterial({color:0xe84b42,emissive:0x66100b}));rearLight.position.set(0,1.24,-.55);bike.add(rearLight);

  let velocity=0,heading=0,ridePhase=0,riderLean=0;
  const position=bike.position;
  function update(dt,keys){
    if(keys.go)velocity=Math.min(velocity+4.5*dt,50/3.6);else if(!keys.reverse)velocity=Math.max(0,velocity-1.0*dt);
    if(keys.brake)velocity=Math.abs(velocity)<.15?0:velocity-Math.sign(velocity)*10*dt;
    if(keys.reverse)velocity=Math.max(-3.5,velocity-5.5*dt);
    const steer=(keys.left?1:0)-(keys.right?1:0),turnRate=1.8*Math.min(Math.abs(velocity)/3,1);
    if(Math.abs(velocity)>.05)heading+=steer*turnRate*dt*Math.sign(velocity);
    if(Math.abs(velocity)>.01){bike.position.x+=Math.sin(heading)*velocity*dt;bike.position.z+=Math.cos(heading)*velocity*dt;}
    bike.position.y=groundHeight(bike.position.x,bike.position.z);
    steeringPivot.rotation.y=steer*.62;
    const targetLean=-steer*(Math.min(Math.abs(velocity)/5,1)*.34);
    riderLean+=(targetLean-riderLean)*Math.min(1,dt*5);
    torso.rotation.z=riderLean;headMesh.rotation.z=riderLean*.55;helmet.rotation.z=riderLean*.55;
    bike.rotation.y=heading;bike.rotation.z=-riderLean;
    rearWheel.rotation.x-=velocity*dt*1.9;frontWheel.rotation.x-=velocity*dt*1.9;
    if(velocity>.25)ridePhase+=dt*(2.2+velocity*.65);
    crankArm.rotation.x=ridePhase;
    riderLegs.forEach(leg=>{
      const phase=ridePhase+(leg.side<0?Math.PI:0);
      const pedalBike=[leg.side*.13,.55+.28*Math.cos(phase),-.03+.28*Math.sin(phase)];
      const hipBike=[leg.side*.11,1.35,-.13],foot=[pedalBike[0]-hipBike[0],pedalBike[1]-hipBike[1],pedalBike[2]-hipBike[2]];
      const knee=[leg.side*.025,foot[1]*.52,foot[2]*.52+.18];
      setBone(leg.upper,[0,0,0],knee);setBone(leg.lower,knee,foot);
      leg.shoe.position.set(foot[0],foot[1]-.015,foot[2]+.045);leg.shoe.rotation.x=phase;
    });
    return {speed:Math.round(Math.abs(velocity)*3.6),velocity,heading,position};
  }
  return {bike,update,setHeading(value){heading=value;bike.rotation.y=value;},get position(){return position;},get heading(){return heading;}};
}
