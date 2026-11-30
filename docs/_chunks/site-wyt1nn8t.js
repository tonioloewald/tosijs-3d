import{H}from"./site-05qjc1kk.js";import{J,K}from"./site-b7btn25z.js";var o="MSFT_sRGBFactors";class IS{constructor(e){this.name=o,this._loader=e,this.enabled=this._loader.isExtensionUsed(o)}dispose(){this._loader=null}loadMaterialPropertiesAsync(e,s,t){return H.LoadExtraAsync(e,s,this.name,async(l,n)=>{if(n){let r=this._loader._getOrCreateMaterialAdapter(t),c=this._loader.loadMaterialPropertiesAsync(e,s,t),a=t.getScene().getEngine().useExactSrgbConversions;if(!r.baseColorTexture)r.baseColor.toLinearSpaceToRef(r.baseColor,a);if(!r.specularColorTexture)r.specularColor.toLinearSpaceToRef(r.specularColor,a);return await c}})}}var i=!1;function wS(){if(i)return;i=!0,K(o),J(o,!0,(e)=>new IS(e))}wS();
export{IS,wS};

//# debugId=EF7EA2E7351C4D5664756E2164756E21
//# sourceMappingURL=site-wyt1nn8t.js.map
