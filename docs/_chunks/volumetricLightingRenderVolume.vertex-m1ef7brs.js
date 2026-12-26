import{Ln}from"./site-h8prec1v.js";import{Lt}from"./site-mscvv1f7.js";import{Gm}from"../hydrate-mh0w2y00.js";import{Er}from"./site-h0da17h0.js";import{i}from"./site-1yf4ncc8.js";var o="volumetricLightingRenderVolumeVertexShader",r=`#include<__decl__sceneVertex>
#include<__decl__meshVertex>
attribute vec3 position;varying vec4 vWorldPos;void main(void) {vec4 worldPos=world*vec4(position,1.0);vWorldPos=worldPos;gl_Position=viewProjection*worldPos;}
`;if(!i.ShadersStore[o])i.ShadersStore[o]=r;var t=[Ln,Lt,Gm,Er];for(let e of t)if(!i.IncludesShadersStore[e.name])i.IncludesShadersStore[e.name]=e.shader;var l={name:o,shader:r};export{l as volumetricLightingRenderVolumeVertexShader};

//# debugId=3F4328FC01E57A9964756E2164756E21
//# sourceMappingURL=volumetricLightingRenderVolume.vertex-m1ef7brs.js.map
