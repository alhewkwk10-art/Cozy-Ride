import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

function mat(color,roughness=.72,metalness=0){return new THREE.MeshStandardMaterial({color,roughness,metalness});}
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

const BIKE_MODELS={
  road:{
    url:new URL("../../assets/bikes/road.glb",import.meta.url).href,
    saddleY:.731,saddleZ:-.226,crankY:.266,crankZ:-.089,pedalRadius:.1725,
    handleY:.89,handleZ:.53
  },
  folding:{
    url:new URL("../../assets/bikes/folding.glb",import.meta.url).href,
    saddleY:.491,saddleZ:-.174,crankY:.278,crankZ:-.101,pedalRadius:.16,
    handleY:1.00,handleZ:.265
  },
  gravel:{
    url:new URL("../../assets/bikes/gravel.glb",import.meta.url).href,
    saddleY:.787,saddleZ:-.251,crankY:.280,crankZ:-.096,pedalRadius:.1725,
    handleY:.95,handleZ:.50
  },
  commuter:{
    url:new URL("../../assets/bikes/commuter.glb",import.meta.url).href,
    saddleY:.709,saddleZ:-.263,crankY:.289,crankZ:-.102,pedalRadius:.17,
    handleY:1.05,handleZ:.12
  }
};

function disposeObject(object){
  object?.traverse?.(child=>{
    child.geometry?.dispose();
    if(child.material){
      const materials=Array.isArray(child.material)?child.material:[child.material];
      materials.forEach(material=>{
        for(const value of Object.values(material))if(value?.isTexture)value.dispose();
        material.dispose();
      });
    }
  });
}

export function createBike(scene,groundHeight=()=>0,initialType="gravel"){
  const bike=new THREE.Group();scene.add(bike);
  const bikeVisual=new THREE.Group();bikeVisual.position.y=.085;bike.add(bikeVisual);
  const riderBody=new THREE.Group();bike.add(riderBody);
  const riderMat=mat(0xd9a45b,.86),skin=mat(0xb9825f,.8),dark=mat(0x202626,.72);
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.19,.48,4,8),riderMat);
  torso.position.set(0,1.55,-.05);torso.rotation.x=-.48;torso.castShadow=true;riderBody.add(torso);
  const headMesh=new THREE.Mesh(new THREE.SphereGeometry(.16,16,12),skin);
  headMesh.position.set(0,1.95,.12);headMesh.castShadow=true;riderBody.add(headMesh);
  const helmet=new THREE.Mesh(new THREE.SphereGeometry(.18,16,10,0,Math.PI*2,0,Math.PI/2),mat(0xe5e8df));
  helmet.position.set(0,2.04,.12);helmet.castShadow=true;riderBody.add(helmet);

  // Rider arms follow the selected model's real handlebar pivot.
  const steeringPivot=new THREE.Group();bike.add(steeringPivot);
  for(const side of [-1,1]){
    const shoulder=[side*.15,.30,-.42],elbow=[side*.27,.13,-.18],hand=[side*.31,0,0];
    tube(steeringPivot,shoulder,elbow,.065,riderMat);
    tube(steeringPivot,elbow,hand,.052,riderMat);
    const glove=new THREE.Mesh(new THREE.SphereGeometry(.065,10,8),dark);
    glove.position.set(...hand);steeringPivot.add(glove);
    const sleeve=new THREE.Mesh(new THREE.SphereGeometry(.105,12,10),riderMat);
    sleeve.position.set(...shoulder);steeringPivot.add(sleeve);
  }

  const riderLegs=[];
  for(const side of [-1,1]){
    const legGroup=new THREE.Group();bike.add(legGroup);
    const upper=tube(legGroup,[0,0,0],[0,-.40,.12],.095,dark);
    const lower=tube(legGroup,[0,-.40,.12],[0,-.80,.10],.065,dark);
    const shoe=new THREE.Mesh(new THREE.BoxGeometry(.13,.10,.24),dark);
    legGroup.add(shoe);
    riderLegs.push({group:legGroup,side,upper,lower,shoe});
  }
  riderLegs.forEach(leg=>{
    leg.upper.userData.baseLength=leg.upper.geometry.parameters.height;
    leg.lower.userData.baseLength=leg.lower.geometry.parameters.height;
  });

  const loader=new GLTFLoader();
  let modelRoot=null,mixer=null,rideAction=null,forkNode=null,pedalNodes=null;
  let currentType=BIKE_MODELS[initialType]?initialType:"gravel";
  let activeConfig=BIKE_MODELS[currentType],loadToken=0;
  let velocity=0,heading=0,ridePhase=0,riderLean=0;
  const pedalWorld=new THREE.Vector3();
  const position=bike.position;

  function applyRiderFit(config){
    const hipY=config.saddleY+.12;
    riderBody.position.y=-.5;
    steeringPivot.position.set(0,config.handleY+.085,config.handleZ);
    riderLegs.forEach(leg=>leg.group.position.set(leg.side*.11,hipY,config.saddleZ+.09));
  }

  async function loadBikeModel(type){
    const config=BIKE_MODELS[type];
    if(!config)throw new Error("Jenis sepeda tidak dikenal");
    const token=++loadToken;
    const gltf=await loader.loadAsync(config.url);
    if(token!==loadToken){disposeObject(gltf.scene);return false;}
    const nextRoot=gltf.scene;
    nextRoot.name="CozyRide_"+type;
    nextRoot.traverse(child=>{
      if(child.isMesh){
        child.castShadow=true;child.receiveShadow=true;
        if(Array.isArray(child.material))child.material.forEach(m=>{m.needsUpdate=true;});
        else if(child.material)child.material.needsUpdate=true;
      }
    });
    const previous=modelRoot;
    mixer?.stopAllAction();
    bikeVisual.clear();
    bikeVisual.add(nextRoot);
    modelRoot=nextRoot;
    forkNode=modelRoot.getObjectByName("Fork")||modelRoot.getObjectByName("Front_Half");
    pedalNodes={left:modelRoot.getObjectByName("Pedal_L"),right:modelRoot.getObjectByName("Pedal_R")};
    mixer=new THREE.AnimationMixer(modelRoot);
    const rideClip=THREE.AnimationClip.findByName(gltf.animations,"Ride Forward");
    rideAction=rideClip?mixer.clipAction(rideClip):null;
    if(rideAction){
      rideAction.setLoop(THREE.LoopRepeat,Infinity);
      rideAction.play();
      rideAction.paused=true;
      rideAction.time=0;
    }
    currentType=type;activeConfig=config;ridePhase=0;
    applyRiderFit(config);
    if(previous)disposeObject(previous);
    return true;
  }

  loadBikeModel(currentType).catch(error=>{
    console.error("Cozy Ride bicycle model failed:",error);
    window.dispatchEvent(new CustomEvent("cozy:error",{detail:"Model sepeda gagal dimuat: "+(error?.message||String(error))+". Periksa koneksi lalu muat ulang."}));
  });

  function update(dt,keys){
    // Keep the established Cozy Ride acceleration, braking, reverse and steering physics.
    if(keys.go)velocity=Math.min(velocity+4.5*dt,50/3.6);
    else if(!keys.reverse)velocity=Math.max(0,velocity-1.0*dt);
    if(keys.brake)velocity=Math.abs(velocity)<.15?0:velocity-Math.sign(velocity)*10*dt;
    if(keys.reverse)velocity=Math.max(-3.5,velocity-5.5*dt);
    const steer=(keys.left?1:0)-(keys.right?1:0),turnRate=1.8*Math.min(Math.abs(velocity)/3,1);
    if(Math.abs(velocity)>.05)heading+=steer*turnRate*dt*Math.sign(velocity);
    if(Math.abs(velocity)>.01){
      bike.position.x+=Math.sin(heading)*velocity*dt;
      bike.position.z+=Math.cos(heading)*velocity*dt;
    }
    bike.position.y=groundHeight(bike.position.x,bike.position.z);
    steeringPivot.rotation.y=steer*.42;
    const targetLean=-steer*(Math.min(Math.abs(velocity)/5,1)*.34);
    riderLean+=(targetLean-riderLean)*Math.min(1,dt*5);
    torso.rotation.z=riderLean;
    headMesh.rotation.z=riderLean*.55;
    helmet.rotation.z=riderLean*.55;
    bike.rotation.y=heading;
    bike.rotation.z=-riderLean;

    if(rideAction&&mixer){
      if(Math.abs(velocity)>.05){
        rideAction.paused=false;
        rideAction.timeScale=Math.max(.25,Math.min(2.4,Math.abs(velocity)/3.8));
      }else rideAction.paused=true;
      mixer.update(dt);
      const duration=rideAction.getClip().duration||1;
      ridePhase=(rideAction.time/duration)*Math.PI*2;
    }else ridePhase+=velocity>.25?dt*(2.2+velocity*.65):0;
    if(forkNode)forkNode.rotation.y=steer*.48;

    const config=activeConfig;
    const hipY=config.saddleY+.12;
    bike.updateMatrixWorld(true);
    riderLegs.forEach(leg=>{
      const phase=ridePhase+(leg.side<0?Math.PI:0);
      const pedalNode=leg.side>0?pedalNodes?.left:pedalNodes?.right;
      let pedalBike;
      if(pedalNode){
        pedalNode.getWorldPosition(pedalWorld);
        bike.worldToLocal(pedalWorld);
        pedalBike=[pedalWorld.x,pedalWorld.y,pedalWorld.z];
      }else{
        pedalBike=[
          leg.side*.08,
          config.crankY+config.pedalRadius*Math.cos(phase),
          config.crankZ+config.pedalRadius*Math.sin(phase)
        ];
      }
      const hipBike=[leg.side*.11,hipY,config.saddleZ+.09];
      const foot=[
        pedalBike[0]-hipBike[0],
        pedalBike[1]-hipBike[1],
        pedalBike[2]-hipBike[2]
      ];
      const knee=[leg.side*.025,foot[1]*.52,foot[2]*.52+.14];
      setBone(leg.upper,[0,0,0],knee);
      setBone(leg.lower,knee,foot);
      leg.shoe.position.set(foot[0],foot[1]-.015,foot[2]+.045);
      leg.shoe.rotation.x=phase;
    });
    return {speed:Math.round(Math.abs(velocity)*3.6),velocity,heading,position};
  }

  return {
    bike,update,
    async setBikeType(type){
      if(!BIKE_MODELS[type])return false;
      if(type===currentType&&modelRoot)return true;
      return loadBikeModel(type);
    },
    get bikeType(){return currentType;},
    setHeading(value){heading=value;bike.rotation.y=value;},
    get position(){return position;},
    get heading(){return heading;}
  };
}
