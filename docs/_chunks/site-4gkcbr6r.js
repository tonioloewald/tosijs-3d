import{U}from"./site-kvk72bfx.js";import{Q,X}from"./site-51rgdk5z.js";var i="KHR_materials_emissive_strength";class mA{constructor(e){this.name=i,this.order=170,this._loader=e,this.enabled=this._loader.isExtensionUsed(i)}dispose(){this._loader=null}loadMaterialPropertiesAsync(e,s,t){return U.LoadExtensionAsync(e,s,this.name,async(r,o)=>(await this._loader.loadMaterialPropertiesAsync(e,s,t),this._loadEmissiveProperties(r,o,t),await Promise.resolve()))}_loadEmissiveProperties(e,s,t){if(s.emissiveStrength!==void 0){let r=this._loader._getOrCreateMaterialAdapter(t);r.emissionLuminance=s.emissiveStrength}}}var n=!1;function Ty(){if(n)return;n=!0,X(i),Q(i,!0,(e)=>new mA(e))}
export{mA,Ty};

//# debugId=B7E59B18DB553BAF64756E2164756E21
//# sourceMappingURL=site-4gkcbr6r.js.map
