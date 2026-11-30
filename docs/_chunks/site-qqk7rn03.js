import{H}from"./site-05qjc1kk.js";import{J,K}from"./site-b7btn25z.js";var o="KHR_materials_ior";class cp{constructor(e){this.name=o,this.order=180,this._loader=e,this.enabled=this._loader.isExtensionUsed(o)}dispose(){this._loader=null}loadMaterialPropertiesAsync(e,r,t){return H.LoadExtensionAsync(e,r,this.name,async(s,i)=>{let n=[];return n.push(this._loader.loadMaterialPropertiesAsync(e,r,t)),n.push(this._loadIorPropertiesAsync(s,i,t)),await Promise.all(n).then(()=>{})})}_loadIorPropertiesAsync(e,r,t){let s=this._loader._getOrCreateMaterialAdapter(t),i=r.ior!==void 0?r.ior:cp._DEFAULT_IOR;return s.specularIor=i,Promise.resolve()}}cp._DEFAULT_IOR=1.5;var a=!1;function nT(){if(a)return;a=!0,K(o),J(o,!0,(e)=>new cp(e))}nT();
export{cp,nT};

//# debugId=DA78B9B4372B301B64756E2164756E21
//# sourceMappingURL=site-qqk7rn03.js.map
