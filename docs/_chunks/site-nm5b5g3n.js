function wp(t){if(!t)return null;if(typeof t==="string")return t;if(typeof t.play==="function")return null;let n=t.name;return typeof n==="string"?n:null}function Ps(t,n){if(n&&typeof n.play==="function")return n;let o=wp(n);return o!==null?t.configuration.coordinator.getSoundAsset(o):null}
export{wp,Ps};

//# debugId=17B724CF5C3B692364756E2164756E21
//# sourceMappingURL=site-nm5b5g3n.js.map
