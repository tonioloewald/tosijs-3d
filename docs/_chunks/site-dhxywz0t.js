import{U}from"./site-kvk72bfx.js";import{Q,X}from"./site-51rgdk5z.js";var t="KHR_materials_ior";class tg{constructor(e){this.name=t,this.order=180,this._loader=e,this.enabled=this._loader.isExtensionUsed(t)}dispose(){this._loader=null}loadMaterialPropertiesAsync(e,r,s){return U.LoadExtensionAsync(e,r,this.name,async(o,i)=>{let n=[];return n.push(this._loader.loadMaterialPropertiesAsync(e,r,s)),n.push(this._loadIorPropertiesAsync(o,i,s)),await Promise.all(n).then(()=>{})})}_loadIorPropertiesAsync(e,r,s){let o=this._loader._getOrCreateMaterialAdapter(s),i=r.ior!==void 0?r.ior:tg._DEFAULT_IOR;return o.specularIor=i,Promise.resolve()}}tg._DEFAULT_IOR=1.5;var a=!1;function Cy(){if(a)return;a=!0,X(t),Q(t,!0,(e)=>new tg(e))}
export{tg,Cy};

//# debugId=59489AEE6D09886364756E2164756E21
//# sourceMappingURL=site-dhxywz0t.js.map
