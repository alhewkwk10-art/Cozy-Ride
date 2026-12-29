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

export function createBike(scene,groundHeight=()=>0,initialType="gravel",renderer=null){
  const bike=new THREE.Group();scene.add(bike);
  const bikeVisual=new THREE.Group();bikeVisual.position.y=.085;bike.add(bikeVisual);
  const riderRoot=new THREE.Group();bike.add(riderRoot);
  const RIDER_MODELS={
    male:{url:"https://cdn.mint.gg/moving-free/v1/hyu8qj6w1pa4397i/mint-animated-road-cyclist-character.glb",scale:.95,hipY:.9107,bones:{spine:"Spine",chest:"Chest",neck:"Neck",armL:"LeftUpperArm",forearmL:"LeftLowerArm",armR:"RightUpperArm",forearmR:"RightLowerArm",thighL:"LeftUpperLeg",calfL:"LeftLowerLeg",footL:"LeftFoot",thighR:"RightUpperLeg",calfR:"RightLowerLeg",footR:"RightFoot"}},
    female:{url:"https://tevy.dev/models/cyclist/v1/lod0.glb",scale:1,hipY:.8851,bones:{spine:"spine",chest:"chest",neck:"neck",armL:"upperarm_L",forearmL:"forearm_L",armR:"upperarm_R",forearmR:"forearm_R",thighL:"thigh_L",calfL:"calf_L",footL:"foot_L",thighR:"thigh_R",calfR:"calf_R",footR:"foot_R"}}
  };
  const loader=new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const ktx2Loader=new KTX2Loader();
  ktx2Loader.setTranscoderPath("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/basis/");
  if(renderer){ktx2Loader.detectSupport(renderer);loader.setKTX2Loader(ktx2Loader);}
  let modelRoot=null,mixer=null,rideAction=null,forkNode=null,pedalNodes=null;
  let riderModel=null,riderType='male',riderBones={},riderBase={};
  let currentType=BIKE_MODELS[initialType]?initialType:"gravel";
  let activeConfig=BIKE_MODELS[currentType],loadToken=0;
  let velocity=0,heading=0,ridePhase=0,riderLean=0;
  const pedalWorld=new THREE.Vector3();
  const position=bike.position;

  function applyRiderFit(config){
    const def=RIDER_MODELS[riderType];
    riderRoot.position.set(0,config.saddleY+.12-def.hipY*def.scale,config.saddleZ+.09);
  }
  function poseRider(type){
    riderBones={};riderBase={};
    for(const [key,name] of Object.entries(RIDER_MODELS[type].bones)){
      const bone=riderModel?.getObjectByName(name)||null;riderBones[key]=bone;
      if(bone)riderBase[key]=bone.rotation.clone();
    }
    const set=(key,x=0,y=0,z=0)=>{const bone=riderBones[key],base=riderBase[key];if(bone&&base)bone.rotation.set(base.x+x,base.y+y,base.z+z);};
    set("spine",-.34);set("chest",-.30);set("neck",.12);
    set("armL",0,-1.02,.10);set("armR",0,1.02,-.10);
    set("forearmL",-.72);set("forearmR",-.72);
    set("thighL",-1.02);set("thighR",-1.02);
    set("calfL",1.46);set("calfR",1.46);
    set("footL",.12);set("footR",.12);
  }
  async function loadRider(type){
    const def=RIDER_MODELS[type];if(!def)throw new Error("Karakter tidak dikenal");
    const gltf=await loader.loadAsync(def.url),next=gltf.scene;next.name="CozyRideRider_"+type;next.scale.setScalar(def.scale);
    next.traverse(child=>{if(child.isMesh){child.castShadow=true;child.receiveShadow=true;}});
    const previous=riderModel;riderRoot.clear();riderRoot.add(next);riderModel=next;riderType=type;
    poseRider(type);applyRiderFit(activeConfig);if(previous)disposeObject(previous);return true;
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

  loadRider(riderType).catch(error=>window.dispatchEvent(new CustomEvent('cozy:error',{detail:'Karakter pesepeda gagal dimuat: '+(error?.message||String(error))}))); 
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
      const cycle=ridePhase;
      const animate=(key,base,amp,offset=0)=>{const bone=riderBones[key],r=riderBase[key];if(!bone||!r)return;bone.rotation.x=r.x+base+Math.sin(cycle+offset)*amp;};
      animate("thighL",-1.02,.34,0);animate("thighR",-1.02,.34,Math.PI);
      animate("calfL",1.46,.48,0);animate("calfR",1.46,.48,Math.PI);
      animate("footL",.12,.12,0);animate("footR",.12,.12,Math.PI);
      applyRiderFit(config);
    }
    return {speed:Math.round(Math.abs(velocity)*3.6),velocity,heading,position};
  }

  return {
    bike,update,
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
