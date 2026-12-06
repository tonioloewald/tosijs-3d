import{U}from"./site-b5ccc65g.js";import{Q,X}from"./site-tmn8ykrh.js";var t="MSFT_sRGBFactors";class iA{constructor(e){this.name=t,this._loader=e,this.enabled=this._loader.isExtensionUsed(t)}dispose(){this._loader=null}loadMaterialPropertiesAsync(e,o,s){return U.LoadExtraAsync(e,o,this.name,async(l,n)=>{if(n){let r=this._loader._getOrCreateMaterialAdapter(s),c=this._loader.loadMaterialPropertiesAsync(e,o,s),a=s.getScene().getEngine().useExactSrgbConversions;if(!r.baseColorTexture)r.baseColor.toLinearSpaceToRef(r.baseColor,a);if(!r.specularColorTexture)r.specularColor.toLinearSpaceToRef(r.specularColor,a);return await c}})}}var i=!1;function uy(){if(i)return;i=!0,X(t),Q(t,!0,(e)=>new iA(e))}
export{iA,uy};

//# debugId=B1D479EF767A88C564756E2164756E21
//# sourceMappingURL=site-az7ag5ap.js.map
