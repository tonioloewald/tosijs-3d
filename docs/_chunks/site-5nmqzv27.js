import{Ce}from"./site-dpg3ymfr.js";import{A,_i}from"./site-jx43j13x.js";function Fm(e,c){let t=c;while(t){let r=e.getObjectReference(t,"nodes");if(r?.startsWith("/nodes/"))return r;t=t.parent}return""}class gI extends Ce{constructor(e){super(e);this.object=this.registerDataInput("object",A),this.value=this.registerDataOutput("value",_i,"")}_updateOutputs(e){this.value.setValue(Fm(e,this.object.getValue(e)),e)}getClassName(){return"FlowGraphObjectReferenceBlock"}}
export{Fm,gI};

//# debugId=608036893B2AEC4D64756E2164756E21
//# sourceMappingURL=site-5nmqzv27.js.map
