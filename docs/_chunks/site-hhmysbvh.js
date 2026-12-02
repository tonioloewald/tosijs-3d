import{U}from"./site-v65fdkjt.js";import{Q,X}from"./site-51rgdk5z.js";var o="KHR_materials_dispersion";class dA{constructor(e){this.name=o,this.order=174,this._loader=e,this.enabled=this._loader.isExtensionUsed(o)}dispose(){this._loader=null}loadMaterialPropertiesAsync(e,r,i){return U.LoadExtensionAsync(e,r,this.name,async(t,s)=>{let n=[];return n.push(this._loader.loadMaterialPropertiesAsync(e,r,i)),n.push(this._loadDispersionPropertiesAsync(t,r,i,s)),await Promise.all(n).then(()=>{})})}_loadDispersionPropertiesAsync(e,r,i,t){let s=this._loader._getOrCreateMaterialAdapter(i);if(s.transmissionWeight==0||!t.dispersion)return Promise.resolve();return s.transmissionDispersionAbbeNumber=20,s.transmissionDispersionScale=t.dispersion,Promise.resolve()}}var a=!1;function vy(){if(a)return;a=!0,X(o),Q(o,!0,(e)=>new dA(e))}
export{dA,vy};

//# debugId=8505D21BDE4B4AC664756E2164756E21
//# sourceMappingURL=site-hhmysbvh.js.map
