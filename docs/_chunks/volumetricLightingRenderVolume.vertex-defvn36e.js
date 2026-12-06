import{Dn}from"./site-qveqbw5p.js";import{Lt}from"./site-mscvv1f7.js";import{Gm}from"../hydrate-6erk94fp.js";import{Ar}from"./site-m31yv994.js";import{i}from"./site-1yf4ncc8.js";var o="volumetricLightingRenderVolumeVertexShader",r=`#include<__decl__sceneVertex>
#include<__decl__meshVertex>
attribute vec3 position;varying vec4 vWorldPos;void main(void) {vec4 worldPos=world*vec4(position,1.0);vWorldPos=worldPos;gl_Position=viewProjection*worldPos;}
`;if(!i.ShadersStore[o])i.ShadersStore[o]=r;var t=[Dn,Lt,Gm,Ar];for(let e of t)if(!i.IncludesShadersStore[e.name])i.IncludesShadersStore[e.name]=e.shader;var l={name:o,shader:r};export{l as volumetricLightingRenderVolumeVertexShader};

//# debugId=38F5B043276B7D4264756E2164756E21
//# sourceMappingURL=volumetricLightingRenderVolume.vertex-defvn36e.js.map
