import{H}from"./site-05qjc1kk.js";import{J,K}from"./site-b7btn25z.js";var t="MSFT_minecraftMesh";class ES{constructor(r){this.name=t,this._loader=r,this.enabled=this._loader.isExtensionUsed(t)}dispose(){this._loader=null}loadMaterialPropertiesAsync(r,s,e){return H.LoadExtraAsync(r,s,this.name,async(o,n)=>{if(n){if(!this._loader._pbrMaterialImpls.get("pbr"))throw Error(`${o}: Material type not supported`);let p=this._loader.loadMaterialPropertiesAsync(r,s,e);if(e.needAlphaBlending())e.forceDepthWrite=!0,e.separateCullingPass=!0;return e.backFaceCulling=e.forceDepthWrite,e.twoSidedLighting=!0,await p}})}}var i=!1;function RS(){if(i)return;i=!0,K(t),J(t,!0,(r)=>new ES(r))}RS();
export{ES,RS};

//# debugId=4999E13C74CEDC2364756E2164756E21
//# sourceMappingURL=site-ywvwmqss.js.map
