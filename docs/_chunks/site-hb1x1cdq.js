import{U}from"./site-b5ccc65g.js";import{Q,X}from"./site-tmn8ykrh.js";var t="MSFT_minecraftMesh";class tA{constructor(r){this.name=t,this._loader=r,this.enabled=this._loader.isExtensionUsed(t)}dispose(){this._loader=null}loadMaterialPropertiesAsync(r,s,e){return U.LoadExtraAsync(r,s,this.name,async(n,o)=>{if(o){if(!this._loader._pbrMaterialImpls.get("pbr"))throw Error(`${n}: Material type not supported`);let p=this._loader.loadMaterialPropertiesAsync(r,s,e);if(e.needAlphaBlending())e.forceDepthWrite=!0,e.separateCullingPass=!0;return e.backFaceCulling=e.forceDepthWrite,e.twoSidedLighting=!0,await p}})}}var i=!1;function cy(){if(i)return;i=!0,X(t),Q(t,!0,(r)=>new tA(r))}
export{tA,cy};

//# debugId=34B4F7892BD97E5D64756E2164756E21
//# sourceMappingURL=site-hb1x1cdq.js.map
