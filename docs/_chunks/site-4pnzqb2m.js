import{Ce}from"./site-7g1e6stt.js";import{E,_i}from"./site-5xw92ewf.js";function Fm(e,c){let t=c;while(t){let r=e.getObjectReference(t,"nodes");if(r?.startsWith("/nodes/"))return r;t=t.parent}return""}class gI extends Ce{constructor(e){super(e);this.object=this.registerDataInput("object",E),this.value=this.registerDataOutput("value",_i,"")}_updateOutputs(e){this.value.setValue(Fm(e,this.object.getValue(e)),e)}getClassName(){return"FlowGraphObjectReferenceBlock"}}
export{Fm,gI};

//# debugId=0DC8D2BD95C0572D64756E2164756E21
//# sourceMappingURL=site-4pnzqb2m.js.map
