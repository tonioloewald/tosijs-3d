import{i}from"./site-1yf4ncc8.js";var e="volumetricLightingBlendVolumePixelShader",t=`varying vec2 vUV;uniform sampler2D textureSampler;uniform sampler2D depthSampler;uniform mat4 invProjection;uniform vec2 outputTextureSize;
#ifdef USE_EXTINCTION
uniform vec3 extinction;
#endif
#define CUSTOM_FRAGMENT_DEFINITIONS
void main(void) {gl_FragColor=texture2D(textureSampler,vUV);
#ifdef USE_EXTINCTION
float depth=texelFetch(depthSampler,ivec2(gl_FragCoord.xy),0).r;
#ifndef IS_NDC_HALF_ZRANGE
depth=depth*2.-1.;
#endif
vec4 ndc=vec4((gl_FragCoord.xy/outputTextureSize)*2.-1.,depth,1.0);vec4 viewPos=invProjection*ndc;viewPos=viewPos/viewPos.w;float eyeDist=length(viewPos);gl_FragColor2=vec4(exp(-extinction*eyeDist),1.0);
#endif
}
`;if(!i.ShadersStore[e])i.ShadersStore[e]=t;var r={name:e,shader:t};export{r as volumetricLightingBlendVolumePixelShader};

//# debugId=B9344A4C2CFA005864756E2164756E21
//# sourceMappingURL=volumetricLightingBlendVolume.fragment-6e0zzvnz.js.map
