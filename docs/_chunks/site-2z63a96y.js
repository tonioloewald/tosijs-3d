import{U}from"./site-b4ezkttx.js";import{Q,X}from"./site-51rgdk5z.js";var t="MSFT_sRGBFactors";class rA{constructor(e){this.name=t,this._loader=e,this.enabled=this._loader.isExtensionUsed(t)}dispose(){this._loader=null}loadMaterialPropertiesAsync(e,o,s){return U.LoadExtraAsync(e,o,this.name,async(l,n)=>{if(n){let r=this._loader._getOrCreateMaterialAdapter(s),c=this._loader.loadMaterialPropertiesAsync(e,o,s),a=s.getScene().getEngine().useExactSrgbConversions;if(!r.baseColorTexture)r.baseColor.toLinearSpaceToRef(r.baseColor,a);if(!r.specularColorTexture)r.specularColor.toLinearSpaceToRef(r.specularColor,a);return await c}})}}var i=!1;function uy(){if(i)return;i=!0,X(t),Q(t,!0,(e)=>new rA(e))}
export{rA,uy};

//# debugId=A0D408DA5D0BD68964756E2164756E21
//# sourceMappingURL=site-2z63a96y.js.map
