import * as THREE from "three";

const mat=(color,roughness=.72,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
function tube(parent,a,b,r,material,radial=10){
  const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),dir=new THREE.Vector3().subVectors(B,A);
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,dir.length(),radial),material);
  mesh.position.copy(A).add(B).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
  mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function setBone(mesh,a,b){
  const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=new THREE.Vector3().subVectors(B,A);
  mesh.position.copy(A).add(B).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());
  mesh.scale.y=d.length()/mesh.userData.baseLength;
}

export function createBike(scene,groundHeight=()=>0,initialType="gravel"){
  const bike=new THREE.Group();scene.add(bike);
  const model=new THREE.Group();bike.add(model);
  const frameMat=mat(0x315c52,.42,.22),dark=mat(0x202626,.72),rubber=mat(0x15191a,.94),metal=mat(0xb9c1bd,.32,.72),saddleMat=mat(0x202625,.62),riderMat=mat(0xd9a45b,.86),skin=mat(0xb9825f,.8);
  const steeringPivot=new THREE.Group();bike.add(steeringPivot);
  const cockpit=new THREE.Group();steeringPivot.add(cockpit);
  const crankArm=new THREE.Group();bike.add(crankArm);
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.19,.48,4,8),riderMat);torso.position.set(0,1.55,-.05);torso.rotation.x=-.48;torso.castShadow=true;bike.add(torso);
  const headMesh=new THREE.Mesh(new THREE.SphereGeometry(.16,16,12),skin);headMesh.position.set(0,1.95,.12);headMesh.castShadow=true;bike.add(headMesh);
  const helmet=new THREE.Mesh(new THREE.SphereGeometry(.18,16,10,0,Math.PI*2,0,Math.PI/2),mat(0xe5e8df));helmet.position.set(0,2.04,.12);bike.add(helmet);
  tube(bike,[0,1.48,-.18],[0,.78,-.2],.075,dark);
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

  let frontWheel,rearWheel,currentType="gravel",velocity=0,heading=0,ridePhase=0,riderLean=0;
  const position=bike.position;
  const clearModel=()=>{while(model.children.length){const o=model.children[0];model.remove(o);o.traverse?.(c=>{c.geometry?.dispose();if(c.material){const materials=Array.isArray(c.material)?c.material:[c.material];materials.forEach(m=>m.dispose());}});}};
  function wheel(z,centerY,radius,tireWidth,tread=false){
    const g=new THREE.Group();g.position.set(0,centerY,z);
    const tor=new THREE.Mesh(new THREE.TorusGeometry(radius,tireWidth,12,48),rubber);tor.rotation.y=Math.PI/2;tor.castShadow=true;g.add(tor);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(radius-tireWidth*.72,.014,8,48),metal);rim.rotation.y=Math.PI/2;g.add(rim);
    for(let i=0;i<20;i++){const a=i*Math.PI/10; tube(g,[0,Math.sin(a)*radius*.94,Math.cos(a)*radius*.94],[0,-Math.sin(a)*radius*.94,-Math.cos(a)*radius*.94],.006,metal,6);}
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.17,12),metal);hub.rotation.z=Math.PI/2;g.add(hub);
    if(tread){for(let i=0;i<32;i++){const a=i*Math.PI/16;const block=new THREE.Mesh(new THREE.BoxGeometry(tireWidth*1.8,.025,.055),dark);block.position.set(0,Math.sin(a)*(radius+tireWidth*.65),Math.cos(a)*(radius+tireWidth*.65));block.rotation.x=-a;g.add(block);}}
    model.add(g);return g;
  }
  function build(type){
    currentType=type;clearModel();while(cockpit.children.length){const o=cockpit.children[0];cockpit.remove(o);o.traverse?.(x=>{x.geometry?.dispose();if(x.material){const ms=Array.isArray(x.material)?x.material:[x.material];ms.forEach(m=>m.dispose());}});}
    const folding=type==="folding",road=type==="road",commuter=type==="commuter";
    const rearZ=folding?-.66:-.82,frontZ=folding?.76:.92;
    const wheelR=folding?.35:.52,hubY=folding?.47:.68, tire=road?.035:folding?.045:commuter?.065:.085;
    const crankY=folding?.49:.55,crankZ=folding?-.02:-.03;
    const seat=[0,folding?1.12:1.12,folding?-.39:-.48],head=[0,folding?1.02:1.08,folding?.48:.58],rear=[0,hubY,rearZ],front=[0,hubY,frontZ],crank=[0,crankY,crankZ];
    const frameTube=folding?.038:road?.032:.043;
    rearWheel=wheel(rearZ,hubY,wheelR,tire,type==="gravel");
    frontWheel=wheel(frontZ,hubY,wheelR,tire,type==="gravel");
    // Frame: each bicycle type gets its own silhouette and proportions.
    if(folding){
      tube(model,rear,seat,frameTube,frameMat);tube(model,seat,head,frameTube,frameMat);
      tube(model,head,crank,frameTube*1.2,frameMat);tube(model,crank,rear,frameTube,frameMat);
      tube(model,[0,.82,-.08],[0,.88,.15],.052,metal);
      const hinge=new THREE.Mesh(new THREE.CylinderGeometry(.085,.085,.12,16),metal);hinge.rotation.z=Math.PI/2;hinge.position.set(0,.88,.03);model.add(hinge);
      const latch=new THREE.Mesh(new THREE.BoxGeometry(.08,.20,.11),dark);latch.position.set(.075,.88,.03);model.add(latch);
    }else{
      tube(model,rear,seat,frameTube,frameMat);tube(model,seat,crank,frameTube,frameMat);tube(model,crank,rear,frameTube,frameMat);
      tube(model,seat,head,frameTube,frameMat);tube(model,head,crank,frameTube,frameMat);
      if(type==="gravel"){tube(model,[0,.72,-.68],[0,.72,-.55],.024,metal);tube(model,[0,.72,.70],[0,.72,.82],.024,metal);}
    }
    // Fork and cockpit.
    steeringPivot.position.set(0,head[1],head[2]);
    tube(cockpit,[0,0,0],[0,hubY-head[1],frontZ-head[2]],folding?.035:.032,metal);
    if(road||type==="gravel"){
      tube(cockpit,[0,.30,0],[0,.30,.18],.026,metal);
      tube(cockpit,[0,.30,.18],[0,.30,.36],.027,dark);
      tube(cockpit,[0,.30,.36],[0,.12,.40],.027,dark);
      tube(cockpit,[0,.12,.40],[0,-.04,.29],.027,dark);
      tube(cockpit,[0,.30,.18],[0,.30,0],.027,dark);
      if(type==="gravel"){tube(cockpit,[0,.30,.36],[0,.34,.45],.026,dark);tube(cockpit,[0,.34,.45],[0,.14,.49],.026,dark);}
    }else{
      const barWidth=folding?.31:.43;
      tube(cockpit,[-barWidth,.30,0],[barWidth,.30,0],.032,dark);
      for(const s of [-1,1]){const grip=new THREE.Mesh(new THREE.CylinderGeometry(.038,.038,.15,10),dark);grip.rotation.z=Math.PI/2;grip.position.set(s*(barWidth-.07),.30,0);cockpit.add(grip);}
      if(folding){tube(cockpit,[0,.30,0],[0,.53,0],.045,metal);tube(cockpit,[0,.53,0],[0,.67,.02],.035,metal);}
    }
    // Seatpost and saddle.
    tube(model,[0,seat[1],seat[2]],[0,1.48,seat[2]-.04],.025,metal);
    const saddle=new THREE.Mesh(new THREE.BoxGeometry(.18,.055,road?.34:.30),saddleMat);saddle.position.set(0,1.50,seat[2]-.04);saddle.castShadow=true;model.add(saddle);
    // Crankset, chainring, rear cassette and chain.
    crankArm.position.set(0,crankY,crankZ);
    const chainring=new THREE.Mesh(new THREE.TorusGeometry(folding?.15:.19,.014,8,36),metal);chainring.position.set(.105,crankY,crankZ);chainring.rotation.y=Math.PI/2;model.add(chainring);
    const cassette=new THREE.Mesh(new THREE.TorusGeometry(folding?.09:.12,.014,8,28),metal);cassette.position.set(.11,hubY,rearZ);cassette.rotation.y=Math.PI/2;model.add(cassette);
    tube(model,[.12,crankY,rearZ*0+crankZ],[.12,hubY,rearZ],.009,metal,6);
    tube(model,[.12,crankY,crankZ],[.12,hubY,rearZ],.009,metal,6);
    tube(crankArm,[0,0,0],[0,.25,.12],.022,metal);tube(crankArm,[0,0,0],[0,-.25,-.12],.022,metal);
    for(const s of [-1,1]){const pedal=new THREE.Mesh(new THREE.BoxGeometry(.22,.04,.08),dark);pedal.position.set(s*.13,s*.27,s*.13);crankArm.add(pedal);}
    // Disc brakes and calipers.
    for(const z of [rearZ,frontZ]){const disc=new THREE.Mesh(new THREE.TorusGeometry(folding?.16:.235,.009,8,36),metal);disc.rotation.y=Math.PI/2;disc.position.set(.105,hubY,z);model.add(disc);const caliper=new THREE.Mesh(new THREE.BoxGeometry(.08,.13,.09),dark);caliper.position.set(.13,hubY+.20,z+.10);model.add(caliper);}
    if(commuter){
      // Full mudguards and a practical rear luggage rack.
      for(const z of [rearZ,frontZ]){const guard=new THREE.Mesh(new THREE.TorusGeometry(wheelR+.055,.018,6,48,Math.PI),dark);guard.rotation.y=Math.PI/2;guard.position.set(0,hubY,z);model.add(guard);}
      tube(model,[0,1.08,rearZ],[0,1.23,rearZ-.10],.018,metal);tube(model,[0,1.23,rearZ-.10],[0,1.23,rearZ+.35],.018,metal);
      tube(model,[-.18,1.23,rearZ-.10],[.18,1.23,rearZ-.10],.018,metal);tube(model,[-.18,1.23,rearZ+.35],[.18,1.23,rearZ+.35],.018,metal);
      for(const s of [-1,1])tube(model,[s*.16,1.23,rearZ-.10],[s*.12,hubY,rearZ],.014,metal);
      const light=new THREE.Mesh(new THREE.BoxGeometry(.09,.06,.04),mat(0xe84b42,.45));light.position.set(0,1.17,rearZ-.12);model.add(light);
      const kick=new THREE.Mesh(new THREE.BoxGeometry(.035,.34,.045),metal);kick.position.set(.13,.40,-.25);kick.rotation.z=-.12;model.add(kick);
    }
    if(folding){const pedalFold=new THREE.Mesh(new THREE.BoxGeometry(.05,.12,.16),dark);pedalFold.position.set(-.16,.50,-.03);model.add(pedalFold);}
  }
  build(initialType);
  function update(dt,keys){
    if(keys.go)velocity=Math.min(velocity+4.5*dt,50/3.6);else if(!keys.reverse)velocity=Math.max(0,velocity-1.0*dt);
    if(keys.brake)velocity=Math.abs(velocity)<.15?0:velocity-Math.sign(velocity)*10*dt;
    if(keys.reverse)velocity=Math.max(-3.5,velocity-5.5*dt);
    const steer=(keys.left?1:0)-(keys.right?1:0),turnRate=1.8*Math.min(Math.abs(velocity)/3,1);
    if(Math.abs(velocity)>.05)heading+=steer*turnRate*dt*Math.sign(velocity);
    if(Math.abs(velocity)>.01){bike.position.x+=Math.sin(heading)*velocity*dt;bike.position.z+=Math.cos(heading)*velocity*dt;}
    bike.position.y=groundHeight(bike.position.x,bike.position.z);
    steeringPivot.rotation.y=steer*.62;
    const targetLean=-steer*(Math.min(Math.abs(velocity)/5,1)*.34);riderLean+=(targetLean-riderLean)*Math.min(1,dt*5);
    torso.rotation.z=riderLean;headMesh.rotation.z=riderLean*.55;helmet.rotation.z=riderLean*.55;
    bike.rotation.y=heading;bike.rotation.z=-riderLean;
    rearWheel.rotation.x-=velocity*dt*1.9;frontWheel.rotation.x-=velocity*dt*1.9;
    if(velocity>.25)ridePhase+=dt*(2.2+velocity*.65);crankArm.rotation.x=ridePhase;
    riderLegs.forEach(leg=>{const phase=ridePhase+(leg.side<0?Math.PI:0);const pedalBike=[leg.side*.13,.55+.28*Math.cos(phase),-.03+.28*Math.sin(phase)];const hipBike=[leg.side*.11,1.35,-.13];const foot=[pedalBike[0]-hipBike[0],pedalBike[1]-hipBike[1],pedalBike[2]-hipBike[2]];const knee=[leg.side*.025,foot[1]*.52,foot[2]*.52+.18];setBone(leg.upper,[0,0,0],knee);setBone(leg.lower,knee,foot);leg.shoe.position.set(foot[0],foot[1]-.015,foot[2]+.045);leg.shoe.rotation.x=phase;});
    return {speed:Math.round(Math.abs(velocity)*3.6),velocity,heading,position};
  }
  return {bike,update,setBikeType(type){if(!["road","folding","gravel","commuter"].includes(type))return false;if(type===currentType)return true;build(type);return true;},get bikeType(){return currentType;},setHeading(value){heading=value;bike.rotation.y=value;},get position(){return position;},get heading(){return heading;}};
}
