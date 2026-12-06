// Backport deferred shader inspection to the pinned r128 renderer. Keeping
// submission inside its program cache preserves its material keys and disposal.
export function parallelWebGL(){
  return {name:'sunset-parallel-webgl',enforce:'pre',transform(code,id){
    if(!id.split('?')[0].replaceAll('\\','/').endsWith('/three/build/three.module.js'))return;
    function replace(old,replacement){
      if(!code.includes(old))throw Error('Unsupported Three.js warm-up ABI: '+old);
      code=code.replace(old,replacement);
    }
    replace('// check for link errors','let inspected = false;\n const inspectLink = () => {\n if ( inspected ) return;\n inspected = true;\n // check for link errors');
    replace('// set up caching for uniform locations','};\n // set up caching for uniform locations');
    replace('cachedUniforms = new WebGLUniforms( gl, program );','inspectLink();\n cachedUniforms = new WebGLUniforms( gl, program );');
    replace('bindingStates.releaseStatesOfProgram( this );','if ( !inspected ) { gl.deleteShader(glVertexShader); gl.deleteShader(glFragmentShader); }\n bindingStates.releaseStatesOfProgram( this );');
    replace('this.compile = function ( scene, camera ) {','this.compile = function ( scene, camera, submitted ) {');
    replace('getProgram( material2, scene, object );','getProgram( material2, scene, object, submitted );');
    replace('getProgram( material, scene, object );','getProgram( material, scene, object, submitted );');
    replace('function getProgram( material, scene, object ) {','function getProgram( material, scene, object, submitted ) {');
    replace('let program = programs.get( programCacheKey );',`let program = programs.get( programCacheKey );
      if (submitted && program) { submitted.add(program.program); return program; }
      if (materialProperties.pendingUniforms?.has(programCacheKey)) {
        materialProperties.uniforms = materialProperties.pendingUniforms.get(programCacheKey);
        materialProperties.pendingUniforms.delete(programCacheKey);
        materialProperties.currentProgram = undefined;
      }`);
    replace('materialProperties.uniforms = parameters.uniforms;',`if (submitted) {
        (materialProperties.pendingUniforms ??= new Map()).set(programCacheKey,parameters.uniforms);
        submitted.add(program.program); return program;
      }
      materialProperties.uniforms = parameters.uniforms;`);
    return {code,map:null};
  }};
}

