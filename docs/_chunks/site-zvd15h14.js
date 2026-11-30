import{ce,H}from"./site-05qjc1kk.js";import{J,K}from"./site-b7btn25z.js";var t="KHR_texture_basisu";class $S{constructor(e){this.name=t,this._loader=e,this.enabled=e.isExtensionUsed(t)}dispose(){this._loader=null}_loadTextureAsync(e,r,o){return H.LoadExtensionAsync(e,r,this.name,async(n,a)=>{let i=r.sampler==null?H.DefaultSampler:ce.Get(`${e}/sampler`,this._loader.gltf.samplers,r.sampler),l=ce.Get(`${n}/source`,this._loader.gltf.images,a.source);return await this._loader._createTextureAsync(e,i,l,(u)=>{o(u)},r._textureInfo.nonColorData?{useRGBAIfASTCBC7NotAvailableWhenUASTC:!0}:void 0,!r._textureInfo.nonColorData)})}}var s=!1;function jS(){if(s)return;s=!0,K(t),J(t,!0,(e)=>new $S(e))}jS();
export{$S,jS};

//# debugId=E9C13624C76FAE7A64756E2164756E21
//# sourceMappingURL=site-zvd15h14.js.map
