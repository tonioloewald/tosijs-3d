import{U}from"./site-b5ccc65g.js";import{Q,X}from"./site-tmn8ykrh.js";var i="KHR_materials_emissive_strength";class pA{constructor(e){this.name=i,this.order=170,this._loader=e,this.enabled=this._loader.isExtensionUsed(i)}dispose(){this._loader=null}loadMaterialPropertiesAsync(e,s,t){return U.LoadExtensionAsync(e,s,this.name,async(r,o)=>(await this._loader.loadMaterialPropertiesAsync(e,s,t),this._loadEmissiveProperties(r,o,t),await Promise.resolve()))}_loadEmissiveProperties(e,s,t){if(s.emissiveStrength!==void 0){let r=this._loader._getOrCreateMaterialAdapter(t);r.emissionLuminance=s.emissiveStrength}}}var n=!1;function Ty(){if(n)return;n=!0,X(i),Q(i,!0,(e)=>new pA(e))}
export{pA,Ty};

//# debugId=8432CAB2FF527CD064756E2164756E21
//# sourceMappingURL=site-frgz2rwh.js.map
