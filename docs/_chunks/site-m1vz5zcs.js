import{U}from"./site-b4ezkttx.js";import{Q,X}from"./site-51rgdk5z.js";var o="KHR_materials_dispersion";class pA{constructor(e){this.name=o,this.order=174,this._loader=e,this.enabled=this._loader.isExtensionUsed(o)}dispose(){this._loader=null}loadMaterialPropertiesAsync(e,r,i){return U.LoadExtensionAsync(e,r,this.name,async(t,s)=>{let n=[];return n.push(this._loader.loadMaterialPropertiesAsync(e,r,i)),n.push(this._loadDispersionPropertiesAsync(t,r,i,s)),await Promise.all(n).then(()=>{})})}_loadDispersionPropertiesAsync(e,r,i,t){let s=this._loader._getOrCreateMaterialAdapter(i);if(s.transmissionWeight==0||!t.dispersion)return Promise.resolve();return s.transmissionDispersionAbbeNumber=20,s.transmissionDispersionScale=t.dispersion,Promise.resolve()}}var a=!1;function yy(){if(a)return;a=!0,X(o),Q(o,!0,(e)=>new pA(e))}
export{pA,yy};

//# debugId=63EDA8F93976EF2964756E2164756E21
//# sourceMappingURL=site-m1vz5zcs.js.map
