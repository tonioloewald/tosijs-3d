import{U}from"./site-t6nr0mav.js";import{Q,X}from"./site-51rgdk5z.js";var i="KHR_materials_emissive_strength";class mE{constructor(e){this.name=i,this.order=170,this._loader=e,this.enabled=this._loader.isExtensionUsed(i)}dispose(){this._loader=null}loadMaterialPropertiesAsync(e,s,t){return U.LoadExtensionAsync(e,s,this.name,async(r,o)=>(await this._loader.loadMaterialPropertiesAsync(e,s,t),this._loadEmissiveProperties(r,o,t),await Promise.resolve()))}_loadEmissiveProperties(e,s,t){if(s.emissiveStrength!==void 0){let r=this._loader._getOrCreateMaterialAdapter(t);r.emissionLuminance=s.emissiveStrength}}}var n=!1;function TS(){if(n)return;n=!0,X(i),Q(i,!0,(e)=>new mE(e))}
export{mE,TS};

//# debugId=3817EC91E905FD7564756E2164756E21
//# sourceMappingURL=site-13xv2ppa.js.map
