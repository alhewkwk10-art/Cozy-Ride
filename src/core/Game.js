import * as THREE from "three";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { ROUTES } from "../world/RouteCatalog.js";
import { buildRoad } from "../world/RoadSystem.js?v=20261231-smoothpass8";
import { buildCity } from "../world/CityWorld.js?v=20261231-smoothpass8";
import { buildMountain, terrainHeight } from "../world/MountainWorld.js?v=20261231-smoothpass8";
import { createBike } from "../bike/Bike.js?v=20261230-brakeanchor1";
import { createTraffic } from "../world/Traffic.js?v=20261231-smoothpass8";

export class CozyWorld {
  constructor(canvas, options={}) {
    this.canvas=canvas;
    this.initialBikeType=options.bikeType||"gravel";
    this.initialRiderType=options.riderType||"male";
    this.scene=new THREE.Scene();
    this.scene.background=new THREE.Color(0xa8cbd7);
    this.scene.fog=new THREE.Fog(0xa8cbd7,95,520);
    this.camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,1800);
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:!matchMedia("(max-width:800px)").matches,powerPreference:"high-performance"});
    const isMobile=matchMedia("(max-width:800px)").matches;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,isMobile?1.25:1.75));
    this.renderer.setSize(innerWidth,innerHeight);
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.18;
    this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.scene.add(new THREE.HemisphereLight(0xeaf5ff,0x526047,1.8));
    const sun=new THREE.DirectionalLight(0xffedcf,3.0);
    sun.position.set(-90,150,-80);
    sun.castShadow=true;
    sun.shadow.mapSize.set(matchMedia("(max-width:800px)").matches?1024:2048,matchMedia("(max-width:800px)").matches?1024:2048);
    sun.shadow.camera.left=-115;sun.shadow.camera.right=115;
    sun.shadow.camera.top=115;sun.shadow.camera.bottom=-115;
    sun.shadow.camera.near=1;sun.shadow.camera.far=360;
    sun.shadow.bias=-0.00018;
    this.scene.add(sun);
    // CC0 Poly Haven daylight sky converted to a PMREM environment map.
    // This gives bike paint, glass, helmets and road props natural reflections
    // while keeping the existing lightweight sky/fog backdrop.
    const pmrem=new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    new RGBELoader().setDataType(THREE.HalfFloatType).load(
      "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloofendal_48d_partly_cloudy_puresky_1k.hdr",
      hdr=>{
        const environment=pmrem.fromEquirectangular(hdr).texture;
        this.scene.environment=environment;
        this.scene.environmentIntensity=.48;
        this.skyTexture=hdr;
        this.scene.background=hdr;
        this.scene.backgroundIntensity=.88;
        pmrem.dispose();
      },
      undefined,
      error=>{console.warn("Cozy Ride daylight environment could not be loaded.",error);pmrem.dispose();}
    );
    this.clock=new THREE.Clock();this.routeId=null;this.curve=null;this.bike=null;this.traffic=null;
    this.keys={go:false,brake:false,reverse:false,left:false,right:false};
    this.cameraDistance=7.2;this.cameraPitch=.22;this.cameraYaw=0;this.dragging=false;this.lastPointer={x:0,y:0};
    this.cameraTarget=new THREE.Vector3();
    this.bindControls();
    addEventListener("resize",()=>this.resize());
    this.chooseRoute(options.route||"bsd");
    this.loop();
  }
  bindControls(){
    document.querySelectorAll(".ctrl").forEach(btn=>{
      const key=btn.dataset.key;
      const on=e=>{
        e.preventDefault();
        try{btn.setPointerCapture(e.pointerId);}catch(_){}
        this.keys[key]=true;
        btn.classList.add("down");
      };
      const off=e=>{
        if(e)e.preventDefault();
        this.keys[key]=false;
        btn.classList.remove("down");
      };
      btn.addEventListener("pointerdown",on);
      btn.addEventListener("pointerup",off);
      btn.addEventListener("pointercancel",off);
      btn.addEventListener("lostpointercapture",off);
      btn.addEventListener("contextmenu",e=>e.preventDefault());
    });
    addEventListener("keydown",e=>{
      if(["ArrowUp","w","W"].includes(e.key))this.keys.go=true;
      if(["ArrowDown","s","S"," "].includes(e.key))this.keys.brake=true;
      if(["ArrowLeft","a","A"].includes(e.key))this.keys.left=true;
      if(["ArrowRight","d","D"].includes(e.key))this.keys.right=true;
      if(["x","X","Shift"].includes(e.key))this.keys.reverse=true;
    });
    addEventListener("keyup",e=>{
      if(["ArrowUp","w","W"].includes(e.key))this.keys.go=false;
      if(["ArrowDown","s","S"," "].includes(e.key))this.keys.brake=false;
      if(["ArrowLeft","a","A"].includes(e.key))this.keys.left=false;
      if(["ArrowRight","d","D"].includes(e.key))this.keys.right=false;
      if(["x","X","Shift"].includes(e.key))this.keys.reverse=false;
    });
    addEventListener("blur",()=>{Object.keys(this.keys).forEach(k=>this.keys[k]=false);document.querySelectorAll(".ctrl").forEach(b=>b.classList.remove("down"));});
    this.canvas.style.touchAction="none";
    this.canvas.addEventListener("pointerdown",e=>{this.dragging=true;this.lastPointer={x:e.clientX,y:e.clientY};this.canvas.setPointerCapture(e.pointerId);});
    this.canvas.addEventListener("pointermove",e=>{
      if(!this.dragging)return;
      const dx=e.clientX-this.lastPointer.x,dy=e.clientY-this.lastPointer.y;
      this.lastPointer={x:e.clientX,y:e.clientY};this.cameraYaw-=dx*.008;
      this.cameraPitch=Math.max(-.12,Math.min(.82,this.cameraPitch+dy*.006));
    });
    const stop=()=>{this.dragging=false;};
    this.canvas.addEventListener("pointerup",stop);this.canvas.addEventListener("pointercancel",stop);
    this.canvas.addEventListener("wheel",e=>{this.cameraDistance=Math.max(4.2,Math.min(12,this.cameraDistance+Math.sign(e.deltaY)*.45));e.preventDefault();},{passive:false});
    document.getElementById("camIn")?.addEventListener("click",()=>this.cameraDistance=Math.max(4.2,this.cameraDistance-.7));
    document.getElementById("camOut")?.addEventListener("click",()=>this.cameraDistance=Math.min(12,this.cameraDistance+.7));
    document.getElementById("camReset")?.addEventListener("click",()=>{this.cameraYaw=0;this.cameraPitch=.22;this.cameraDistance=7.2;});
  }
  clearWorld(){
    while(this.scene.children.length>2){
      const o=this.scene.children[this.scene.children.length-1];this.scene.remove(o);
      o.traverse?.(child=>{if(child.geometry)child.geometry.dispose();});
      if(o.geometry)o.geometry.dispose();
    }
  }
  chooseRoute(id){
    this.clearWorld();this.traffic=null;this.routeId=id;this.scene.userData.activeWorld=id;const route=ROUTES[id];
    const points=route.points.map(([x,y,z])=>new THREE.Vector3(x,id==="mountain"?terrainHeight(x,z)+.6:y,z));
    if(id==="bsd"){
      this.scene.background.set(0xa8cbd7);this.scene.fog.color.set(0xa8cbd7);this.scene.fog.near=95;this.scene.fog.far=520;
    }else{
      this.scene.background.set(0xa9c6d0);this.scene.fog.color.set(0xa9c6d0);this.scene.fog.near=125;this.scene.fog.far=690;
    }
    this.curve=buildRoad(this.scene,points,{width:id==="bsd"?13.5:8.5,urban:id==="bsd"});
    if(id==="mountain")buildMountain(this.scene,this.curve,8.5);
    if(id==="bsd"){buildCity(this.scene,this.curve);this.traffic=createTraffic(this.scene,this.curve,16);}
    const start=this.curve.getPointAt(.025),tan=this.curve.getTangentAt(.025);
    // Follow the actual smoothed road spline, not the unsmoothed terrain function.
    // Wheel hub is 0.68 above the bike root and tire outer radius is 0.595;
    // asphalt is 0.035 above the spline, so the bike root belongs at splineY - 0.05.
    const mountainRoadSamples=id==="mountain"?Array.from({length:501},(_,i)=>this.curve.getPointAt(i/500)):null;
    const ground=(x,z)=>{
      if(id!=="mountain")return -.05;
      let best=Infinity,roadY=0;
      for(const p of mountainRoadSamples){const dx=x-p.x,dz=z-p.z,d=dx*dx+dz*dz;if(d<best){best=d;roadY=p.y;}}
      return roadY-.05;
    };
    this.bike=createBike(this.scene,ground,this.initialBikeType,this.renderer,this.initialRiderType);
    this.bike.bike.position.set(start.x,ground(start.x,start.z),start.z);
    this.bike.setHeading(Math.atan2(tan.x,tan.z));
    this.camera.position.set(start.x-tan.x*7,6.5,start.z-tan.z*7);
    this.cameraTarget.set(start.x,1.3,start.z);this.camera.lookAt(this.cameraTarget);
    return route;
  }
  resize(){this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);}
  loop(){
    requestAnimationFrame(()=>this.loop());
    const dt=Math.min(this.clock.getDelta(),.04);
    if(this.bike){
      const state=this.bike.update(dt,this.keys);
      if(this.traffic)this.traffic.update(dt);
      const angle=state.heading+this.cameraYaw,horizontal=Math.cos(this.cameraPitch)*this.cameraDistance;
      const pos=this.bike.position;
      const desired=new THREE.Vector3(pos.x-Math.sin(angle)*horizontal,pos.y+1.1+Math.sin(this.cameraPitch)*this.cameraDistance,pos.z-Math.cos(angle)*horizontal);
      this.camera.position.lerp(desired,1-Math.pow(.001,dt));
      const forward=new THREE.Vector3(Math.sin(state.heading),0,Math.cos(state.heading));
      this.cameraTarget.copy(pos).add(forward.multiplyScalar(1.15));this.cameraTarget.y+=1.05;
      this.camera.lookAt(this.cameraTarget);
      const speed=document.getElementById("speed");if(speed)speed.textContent=state.speed;
    }
    this.renderer.render(this.scene,this.camera);
  }
}
