import{U}from"./site-t6nr0mav.js";import{Q,X}from"./site-51rgdk5z.js";var t="MSFT_minecraftMesh";class iE{constructor(r){this.name=t,this._loader=r,this.enabled=this._loader.isExtensionUsed(t)}dispose(){this._loader=null}loadMaterialPropertiesAsync(r,s,e){return U.LoadExtraAsync(r,s,this.name,async(n,o)=>{if(o){if(!this._loader._pbrMaterialImpls.get("pbr"))throw Error(`${n}: Material type not supported`);let p=this._loader.loadMaterialPropertiesAsync(r,s,e);if(e.needAlphaBlending())e.forceDepthWrite=!0,e.separateCullingPass=!0;return e.backFaceCulling=e.forceDepthWrite,e.twoSidedLighting=!0,await p}})}}var i=!1;function cS(){if(i)return;i=!0,X(t),Q(t,!0,(r)=>new iE(r))}
export{iE,cS};

//# debugId=95449D0B69A9516164756E2164756E21
//# sourceMappingURL=site-3xcyb2sv.js.map
