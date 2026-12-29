import * as THREE from "three";
import { ROUTES } from "../world/RouteCatalog.js";
import { buildRoad } from "../world/RoadSystem.js";
import { buildCity } from "../world/CityWorld.js";
import { buildMountain, terrainHeight } from "../world/MountainWorld.js";

export class CozyWorld {
  constructor(canvas) {
    this.canvas=canvas;this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0xa8cbd7);
    this.scene.fog=new THREE.Fog(0xa8cbd7,95,520);
    this.camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,1800);
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:!matchMedia("(max-width:800px)").matches,powerPreference:"high-performance"});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));this.renderer.setSize(innerWidth,innerHeight);this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.scene.add(new THREE.HemisphereLight(0xeaf7ff,0x64745c,2.0));
    const sun=new THREE.DirectionalLight(0xffedcf,2.1);sun.position.set(-90,150,-80);this.scene.add(sun);
    this.clock=new THREE.Clock();this.routeId=null;this.curve=null;this.cameraTarget=new THREE.Vector3(0,1,0);
    addEventListener("resize",()=>this.resize());this.chooseRoute("bsd");this.loop();
  }
  clearWorld(){while(this.scene.children.length>2){const o=this.scene.children[this.scene.children.length-1];this.scene.remove(o);if(o.geometry)o.geometry.dispose();}}
  chooseRoute(id){
    this.clearWorld();this.routeId=id;const route=ROUTES[id];
    const points=route.points.map(([x,y,z])=>new THREE.Vector3(x,id==="mountain"?terrainHeight(x,z)+.18:y,z));
    if(id==="bsd"){this.scene.background.set(0xa8cbd7);this.scene.fog.color.set(0xa8cbd7);this.scene.fog.near=95;this.scene.fog.far=520;buildCity(this.scene);}
    else{this.scene.background.set(0xa9c6d0);this.scene.fog.color.set(0xa9c6d0);this.scene.fog.near=100;this.scene.fog.far=560;buildMountain(this.scene);}
    this.curve=buildRoad(this.scene,points,{width:id==="bsd"?13.5:8.5});
    const start=this.curve.getPointAt(.025),tan=this.curve.getTangentAt(.025);
    this.cameraTarget.set(start.x,1.1,start.z);
    this.camera.position.set(start.x-tan.x*12,7.2,start.z-tan.z*12);
    this.camera.lookAt(this.cameraTarget);
    return route;
  }
  resize(){this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);}
  loop(){requestAnimationFrame(()=>this.loop());this.renderer.render(this.scene,this.camera);}
}
