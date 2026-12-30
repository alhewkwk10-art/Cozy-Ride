import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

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
    handleY:.89,handleZ:.36,handleHalfWidth:.22
  },
  folding:{
    url:new URL("../../assets/bikes/folding.glb",import.meta.url).href,
    saddleY:.491,saddleZ:-.174,crankY:.278,crankZ:-.101,pedalRadius:.16,
    handleY:1.00,handleZ:.265,handleHalfWidth:.31,riderSeatLift:.62
  },
  gravel:{
    url:new URL("../../assets/bikes/gravel.glb",import.meta.url).href,
    saddleY:.787,saddleZ:-.251,crankY:.280,crankZ:-.096,pedalRadius:.1725,
    handleY:.95,handleZ:.34,handleHalfWidth:.22
  },
  commuter:{
    url:new URL("../../assets/bikes/commuter.glb",import.meta.url).href,
    saddleY:.709,saddleZ:-.263,crankY:.289,crankZ:-.102,pedalRadius:.17,
    handleY:1.05,handleZ:.12,handleHalfWidth:.30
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

export function createBike(scene,groundHeight=()=>0,initialType="gravel",renderer=null,initialRider="male"){
  const bike=new THREE.Group();scene.add(bike);
  const bikeVisual=new THREE.Group();bikeVisual.position.y=.085;bike.add(bikeVisual);
  const riderRoot=new THREE.Group();bike.add(riderRoot);
  const RIDER_MODELS={
    male:{url:"https://cdn.mint.gg/moving-free/v1/hyu8qj6w1pa4397i/mint-animated-road-cyclist-character.glb",scale:.95,hipY:.9107,bones:{spine:"Spine",chest:"Chest",neck:"Neck",armL:"LeftUpperArm",forearmL:"LeftLowerArm",handL:"LeftHand",armR:"RightUpperArm",forearmR:"RightLowerArm",handR:"RightHand",thighL:"LeftUpperLeg",calfL:"LeftLowerLeg",footL:"LeftFoot",thighR:"RightUpperLeg",calfR:"RightLowerLeg",footR:"RightFoot"}},
    female:{url:"https://tevy.dev/models/cyclist/v1/lod0.glb",scale:1,hipY:.8851,bones:{spine:"spine",chest:"chest",neck:"neck",armL:"upperarm_L",forearmL:"forearm_L",handL:"hand_L",armR:"upperarm_R",forearmR:"forearm_R",handR:"hand_R",thighL:"thigh_L",calfL:"calf_L",footL:"foot_L",thighR:"thigh_R",calfR:"calf_R",footR:"foot_R"}}
  };
  const loader=new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const ktx2Loader=new KTX2Loader();
  ktx2Loader.setTranscoderPath("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/basis/");
  if(renderer){ktx2Loader.detectSupport(renderer);loader.setKTX2Loader(ktx2Loader);}
  let modelRoot=null,mixer=null,rideAction=null,forkNode=null,pedalNodes=null;
  let riderModel=null,riderType=initialRider==='female'?'female':'male',riderBones={},riderBase={},riderLegData={},riderArmData={};
  let currentType=BIKE_MODELS[initialType]?initialType:"gravel";
  let activeConfig=BIKE_MODELS[currentType],loadToken=0;
  let velocity=0,heading=0,ridePhase=0,riderLean=0;
  const pedalWorld=new THREE.Vector3();
  const position=bike.position;

  function applyRiderFit(config){
    const def=RIDER_MODELS[riderType];
    // Raise the pelvis anchor above the saddle so the visible seat area rests on top instead of clipping into it.
    // Leg IK still solves the feet back onto the pedals, preserving the already-correct pedal alignment.
    riderRoot.position.set(0,config.saddleY+bikeVisual.position.y+(config.riderSeatLift??.33)-def.hipY*def.scale,config.saddleZ-.035);
  }
  function poseRider(type){
    riderBones={};riderBase={};
    for(const [key,name] of Object.entries(RIDER_MODELS[type].bones)){
      const bone=riderModel?.getObjectByName(name)||null;riderBones[key]=bone;
      if(bone)riderBase[key]=bone.rotation.clone();
    }
    const set=(key,x=0,y=0,z=0)=>{const bone=riderBones[key],base=riderBase[key];if(bone&&base)bone.rotation.set(base.x+x,base.y+y,base.z+z);};
    set("spine",.34);set("chest",.30);set("neck",-.12);


  }
  async function loadRider(type){
    const def=RIDER_MODELS[type];if(!def)throw new Error("Karakter tidak dikenal");
    const gltf=await loader.loadAsync(def.url),next=gltf.scene;next.name="CozyRideRider_"+type;next.scale.setScalar(def.scale);
    next.traverse(child=>{if(child.isMesh){child.castShadow=true;child.receiveShadow=true;}});
    const previous=riderModel;riderRoot.clear();riderRoot.add(next);riderModel=next;riderType=type;
    poseRider(type);applyRiderFit(activeConfig);
    riderModel.updateMatrixWorld(true);riderRoot.updateMatrixWorld(true);
    riderLegData={};riderArmData={};
    for(const side of ["L","R"]){
      const upper=riderBones["thigh"+side],lower=riderBones["calf"+side],foot=riderBones["foot"+side];
      if(!upper||!lower||!foot)continue;
      const p1=upper.getWorldPosition(new THREE.Vector3()),p2=lower.getWorldPosition(new THREE.Vector3()),p3=foot.getWorldPosition(new THREE.Vector3());
      riderRoot.worldToLocal(p1);riderRoot.worldToLocal(p2);riderRoot.worldToLocal(p3);
      riderLegData[side]={upper,lower,foot,upperLength:p1.distanceTo(p2),lowerLength:p2.distanceTo(p3),upperChild:lower.position.clone(),lowerChild:foot.position.clone()};
      const arm=riderBones["arm"+side],forearm=riderBones["forearm"+side],hand=riderBones["hand"+side];
      if(arm&&forearm&&hand){
        const a1=arm.getWorldPosition(new THREE.Vector3()),a2=forearm.getWorldPosition(new THREE.Vector3()),a3=hand.getWorldPosition(new THREE.Vector3());
        riderRoot.worldToLocal(a1);riderRoot.worldToLocal(a2);riderRoot.worldToLocal(a3);
        riderArmData[side]={upper:arm,lower:forearm,hand,upperLength:a1.distanceTo(a2),lowerLength:a2.distanceTo(a3),upperChild:forearm.position.clone(),lowerChild:hand.position.clone()};
      }
    }
    if(previous)disposeObject(previous);return true;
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

  const riderReady=loadRider(riderType).catch(error=>{
    window.dispatchEvent(new CustomEvent('cozy:error',{detail:'Karakter pesepeda gagal dimuat: '+(error?.message||String(error))}));
    throw error;
  });
  const bikeReady=loadBikeModel(currentType).catch(error=>{
    console.error("Cozy Ride bicycle model failed:",error);
    window.dispatchEvent(new CustomEvent("cozy:error",{detail:"Model sepeda gagal dimuat: "+(error?.message||String(error))+". Periksa koneksi lalu muat ulang."}));
    throw error;
  });
  const ready=Promise.all([riderReady,bikeReady]);
  ready.catch(()=>{});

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

    const targetLean=-steer*(Math.min(Math.abs(velocity)/5,1)*.34);
    riderLean+=(targetLean-riderLean)*Math.min(1,dt*5);
    riderRoot.rotation.z=riderLean*.42;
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
    if(riderModel){
      applyRiderFit(config);
      bike.updateMatrixWorld(true);riderRoot.updateMatrixWorld(true);
      const solveLeg=(side,phaseOffset)=>{
        const data=riderLegData[side];if(!data)return;
        const hipWorld=data.upper.getWorldPosition(new THREE.Vector3());
        const hipBike=bike.worldToLocal(hipWorld.clone());
        const leftPedal=pedalNodes?.left?.getWorldPosition(new THREE.Vector3());
        const rightPedal=pedalNodes?.right?.getWorldPosition(new THREE.Vector3());
        const leftLocal=leftPedal?bike.worldToLocal(leftPedal.clone()):null;
        const rightLocal=rightPedal?bike.worldToLocal(rightPedal.clone()):null;
        const pedalNode=leftLocal&&rightLocal?(Math.abs(leftLocal.x-hipBike.x)<Math.abs(rightLocal.x-hipBike.x)?pedalNodes.left:pedalNodes.right):null;
        let targetWorld;
        if(pedalNode){
          targetWorld=pedalNode.getWorldPosition(new THREE.Vector3());
        }else{
          const phase=ridePhase+phaseOffset;
          const targetBike=new THREE.Vector3(hipBike.x<0?-.08:.08,config.crankY+config.pedalRadius*Math.cos(phase),config.crankZ+config.pedalRadius*Math.sin(phase));
          targetWorld=bike.localToWorld(targetBike);
        }
        const target=riderRoot.worldToLocal(targetWorld);
        const hip=data.upper.getWorldPosition(new THREE.Vector3());riderRoot.worldToLocal(hip);
        const delta=target.clone().sub(hip),distance=delta.length();
        if(distance<.001)return;
        const minReach=Math.abs(data.upperLength-data.lowerLength)+.001;
        const maxReach=data.upperLength+data.lowerLength-.002;
        delta.setLength(THREE.MathUtils.clamp(distance,minReach,maxReach));
        const d=delta.length(),u=delta.clone().normalize();
        const plane=new THREE.Vector3(0,0,1).addScaledVector(u,-u.z);
        if(plane.lengthSq()<.001)plane.set(1,0,0).addScaledVector(u,-u.x);
        plane.normalize();
        const along=(data.upperLength*data.upperLength-data.lowerLength*data.lowerLength+d*d)/(2*d);
        const height=Math.sqrt(Math.max(.0001,data.upperLength*data.upperLength-along*along));
        const knee=hip.clone().addScaledVector(u,along).addScaledVector(plane,height);
        // Convert the IK joint positions into each bone parent's local space.
        // Applying only the inverse parent rotation is incorrect for nested GLTF rigs:
        // it makes the legs swing behind the rider instead of following the pedals.
        const kneeWorld=riderRoot.localToWorld(knee.clone());
        const upperParent=data.upper.parent;
        const hipParent=upperParent.worldToLocal(hipWorld.clone());
        const kneeParent=upperParent.worldToLocal(kneeWorld.clone());
        const upperDir=kneeParent.sub(hipParent).normalize();
        data.upper.quaternion.setFromUnitVectors(data.upperChild.clone().normalize(),upperDir);
        riderModel.updateMatrixWorld(true);
        const lowerParent=data.lower.parent;
        const kneeLower=lowerParent.worldToLocal(kneeWorld.clone());
        const targetLower=lowerParent.worldToLocal(riderRoot.localToWorld(target.clone()));
        const lowerDir=targetLower.sub(kneeLower).normalize();
        data.lower.quaternion.setFromUnitVectors(data.lowerChild.clone().normalize(),lowerDir);
        const baseFoot=riderBase["foot"+side];
        if(baseFoot)data.foot.rotation.set(baseFoot.x,baseFoot.y,baseFoot.z);
      };
      solveLeg("L",0);solveLeg("R",Math.PI);
      const solveArm=(side)=>{
        const data=riderArmData[side];if(!data)return;
        const shoulderWorld=data.upper.getWorldPosition(new THREE.Vector3());
        const shoulderBike=bike.worldToLocal(shoulderWorld.clone());
        // Use the actual brake-lever grip points from the selected bicycle GLB.
        // This avoids guessed handlebar coordinates that can leave the rider's hands floating.
        const gripNode=modelRoot?.getObjectByName(side==="L"?"Brake_Lever_L":"Brake_Lever_R");
        let targetBike;
        if(gripNode){
          const gripWorld=gripNode.getWorldPosition(new THREE.Vector3());
          targetBike=bike.worldToLocal(gripWorld);
          targetBike.y-=.015;
          targetBike.z-=.035;
        }else{
          const gripX=config.handleHalfWidth??.31;
          targetBike=new THREE.Vector3(shoulderBike.x<0?-gripX:gripX,config.handleY+.01,config.handleZ-.04);
        }
        const target=riderRoot.worldToLocal(bike.localToWorld(targetBike));
        const shoulder=data.upper.getWorldPosition(new THREE.Vector3());riderRoot.worldToLocal(shoulder);
        const delta=target.clone().sub(shoulder),distance=delta.length();if(distance<.001)return;
        const minReach=Math.abs(data.upperLength-data.lowerLength)+.001,maxReach=data.upperLength+data.lowerLength-.002;
        delta.setLength(THREE.MathUtils.clamp(distance,minReach,maxReach));
        const d=delta.length(),u=delta.clone().normalize();
        const plane=new THREE.Vector3(0,-1,0).addScaledVector(u,u.y);
        if(plane.lengthSq()<.001)plane.set(side==="L"?-1:1,0,0).addScaledVector(u,-u.x*(side==="L"?-1:1));
        plane.normalize();
        const along=(data.upperLength*data.upperLength-data.lowerLength*data.lowerLength+d*d)/(2*d);
        const height=Math.sqrt(Math.max(.0001,data.upperLength*data.upperLength-along*along));
        const elbow=shoulder.clone().addScaledVector(u,along).addScaledVector(plane,height);
        const elbowWorld=riderRoot.localToWorld(elbow.clone());
        const upperParent=data.upper.parent;
        const shoulderParent=upperParent.worldToLocal(shoulderWorld.clone());
        const elbowParent=upperParent.worldToLocal(elbowWorld.clone());
        const upperDir=elbowParent.sub(shoulderParent).normalize();
        data.upper.quaternion.setFromUnitVectors(data.upperChild.clone().normalize(),upperDir);
        riderModel.updateMatrixWorld(true);
        const lowerParent=data.lower.parent;
        const elbowLower=lowerParent.worldToLocal(elbowWorld.clone());
        const targetLower=lowerParent.worldToLocal(riderRoot.localToWorld(target.clone()));
        const lowerDir=targetLower.sub(elbowLower).normalize();
        data.lower.quaternion.setFromUnitVectors(data.lowerChild.clone().normalize(),lowerDir);
      };
      solveArm("L");solveArm("R");
    }
    return {speed:Math.round(Math.abs(velocity)*3.6),velocity,heading,position};
  }

  return {
    bike,update,ready,
    async setBikeType(type){
      if(!BIKE_MODELS[type])return false;
      if(type===currentType&&modelRoot)return true;
      return loadBikeModel(type);
    },
    async setRiderType(type){if(!RIDER_MODELS[type])return false;if(type===riderType&&riderModel)return true;return loadRider(type);},
    get riderType(){return riderType;},

    get bikeType(){return currentType;},
    setHeading(value){heading=value;bike.rotation.y=value;},
    get position(){return position;},
    get heading(){return heading;}
  };
}
