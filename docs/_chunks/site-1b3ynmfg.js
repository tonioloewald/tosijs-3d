import{U}from"./site-b4ezkttx.js";import{Q,X}from"./site-51rgdk5z.js";var t="MSFT_minecraftMesh";class iA{constructor(r){this.name=t,this._loader=r,this.enabled=this._loader.isExtensionUsed(t)}dispose(){this._loader=null}loadMaterialPropertiesAsync(r,s,e){return U.LoadExtraAsync(r,s,this.name,async(n,o)=>{if(o){if(!this._loader._pbrMaterialImpls.get("pbr"))throw Error(`${n}: Material type not supported`);let p=this._loader.loadMaterialPropertiesAsync(r,s,e);if(e.needAlphaBlending())e.forceDepthWrite=!0,e.separateCullingPass=!0;return e.backFaceCulling=e.forceDepthWrite,e.twoSidedLighting=!0,await p}})}}var i=!1;function cy(){if(i)return;i=!0,X(t),Q(t,!0,(r)=>new iA(r))}
export{iA,cy};

//# debugId=541950605A554B9364756E2164756E21
//# sourceMappingURL=site-1b3ynmfg.js.map
