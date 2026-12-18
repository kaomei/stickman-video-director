#!/usr/bin/env python3
"""Standalone B6 authored-scene runtime, using the complete painted V90 engine."""
from pathlib import Path
from types import SimpleNamespace
import argparse, hashlib, importlib.util, json, math, shutil, subprocess, sys, time
from contextlib import contextmanager

sys.dont_write_bytecode=True
# Validation may parse local package data, but must never execute an edited helper.
TRUSTED_PUPPET_RUNTIME_SHA256='a0a1232a30ed9f840dd3cff522b7aa2549c6f47218ba1ff2f64d56b69ab2b660'
TRUSTED_CAPTION_RUNTIME_SHA256='5fc03a3f38dce9f55609f2059077125ecc30b7f5fa1d31580f9e007fcf23200b'
TRUSTED_ASSET_ROLES_SHA256='34355da32469e49ceb1ebdbbb1c443d025b4ae4e76aa8394789075f9ef18f1f2'
TRUSTED_MOTION_REVIEW_SHA256='2f5134a0e7bd62ae8718d2e5d3c723cbd50d7948dd98f1984f594cb94f3a893f'
TRUSTED_ACTIONS_SHA256='4efcf86cb4f677f1369ca62bb5c87021262c8d92493428f4c91171280760db27'
TRUSTED_ITERATION_SHA256='c419ca71f8fe66a5a3c870ecb5df4b8c67c8da734feba4f5d41c7be4457e5910'
TRUSTED_PREFLIGHT_SHA256='561c976f7e8be8ab446e37cbbfcf2fa8d99e9c2d24219291a4f036000fe67e2d'
LEGACY_MOTION_REVIEW_SHA256='b2f813cf6d42f65d73053eb75565e6f7ee3f32af7f58600679aa6bd042d921ed'
LEGACY_ITERATION_SHA256='37aac116a54c860aaa5dca66ae7dbc0e68ab9bf2d9296e7c1c49c5e11dc8f1b0'
FROZEN_V90_EXAMPLE_SHA256={
    'scene':'dffaba09358cfdeafc9a3a04f29483910f4a8667159fbdbd60094b9185239947',
    'native_plan':'c0cdbfa77603936aa69ffdf3f211b28566fd14292172593fd63324a9d749620c',
    'engine_manifest':'5b717ae1309e1a7b29e17dd12c0382dcec5521e10977003915f2fd026b5cc0fd',
    'source_fixture':'0a72e56eaa011f3daa4f5aceac281b7a8ff1d633807a0da475eb2ec562254236',
}
def read(p): return json.loads(Path(p).read_text())
def save(p,v): Path(p).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
def sha(p):
    digest = hashlib.sha256()
    with Path(p).open('rb') as source:
        for chunk in iter(lambda: source.read(256 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()
def require(ok,msg):
    if not ok: raise ValueError(msg)
def resource_key(path):
    # Project JSON uses portable slash keys; both unchanged read collectors emit
    # native separators. Preserve literal backslashes in POSIX filenames.
    return Path(path).as_posix()
def check_resource_reads(reads,inputs,output):
    observed={resource_key(rel) for rel in reads}
    declared={resource_key(rel) for rel in inputs}
    output_prefix=resource_key(output).rstrip('/')+'/'
    undeclared=sorted(rel for rel in observed if not rel.startswith('engine/')
                      and not rel.startswith(output_prefix) and rel not in declared)
    require(not undeclared,'Declare project-local code/art dependencies in inputs: '+str(undeclared))
    return observed
LOCAL_FONT_MANIFEST_FILES=frozenset({
    'source/fonts/Arial.ttf','source/fonts/ArialBlack.ttf',
    'source/fonts/CourierNewBold.ttf','font-provenance.json',
})
FALLBACK_FONT_LICENSE_FILES={
    'NotoSans.ttf':'source/fonts/OFL-NotoSans.txt',
    'Nunito.ttf':'source/fonts/OFL-Nunito.txt',
}
def required_font_license_files(base, manifest):
    require(LOCAL_FONT_MANIFEST_FILES.issubset(manifest['files']),
            'Installed engine font/provenance entries required')
    rows=read(local(base,'font-provenance.json')).get('fonts')
    expected={'source/fonts/Arial.ttf':'NotoSans.ttf',
              'source/fonts/ArialBlack.ttf':'Nunito.ttf',
              'source/fonts/CourierNewBold.ttf':'NotoSans.ttf'}
    require(isinstance(rows,list) and len(rows)==len(expected) and
            {row.get('path') for row in rows}==set(expected),
            'Fallback font license requires complete font provenance')
    licenses=set()
    for row in rows:
        if row.get('kind')=='system-local':continue
        require(row.get('kind')=='open-fallback' and row.get('fallback_font')==expected[row['path']],
                'Fallback font license has unsupported font provenance')
        rel=FALLBACK_FONT_LICENSE_FILES[row['fallback_font']]
        require(row.get('license_path')==rel,'Fallback font license path missing or incorrect: '+rel)
        require(rel in manifest['files'],'Fallback font license missing from manifest: '+rel)
        require(row.get('license_sha256')==manifest['files'][rel],
                'Fallback font license fingerprint mismatch: '+rel)
        require(sha(local(base,rel))==manifest['files'][rel],
                'Locked engine changed: fallback font license '+rel)
        licenses.add(rel)
    return licenses
def frozen_engine_manifest_sha(path):
    # The public source is frozen; fonts are provisioned locally at init, then
    # pinned by the complete project manifest and its review fingerprint.
    manifest=read(path)
    licenses=required_font_license_files(Path(path).parent,manifest)
    core={**manifest,'files':{rel:digest for rel,digest in manifest['files'].items()
                             if rel not in LOCAL_FONT_MANIFEST_FILES | licenses}}
    return hashlib.sha256(json.dumps(core,sort_keys=True,separators=(',',':')).encode()).hexdigest()
def local(base,rel):
    base=Path(base).resolve()
    require(isinstance(rel,str) and rel and not Path(rel).is_absolute(),'Project-relative input required')
    p=(base/rel).resolve(); require(p.is_relative_to(base) and p.is_file(),'Missing/escaped input: '+rel);return p
def module(name,p):
    spec=importlib.util.spec_from_file_location(name,p);m=importlib.util.module_from_spec(spec);sys.modules[name]=m;spec.loader.exec_module(m);return m

def verified_module(name,path,expected_sha,label='character runtime',legacy_sha=None):
    # Execute exactly the verified source bytes, never a project-local .pyc cache.
    source=Path(path).read_bytes()
    require(hashlib.sha256(source).hexdigest() in (expected_sha, legacy_sha),
            'Untrusted '+label+' changed; validation refuses to execute the edited project helper')
    spec=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(spec)
    sys.modules[name]=m;exec(compile(source,str(path),'exec'),m.__dict__);return m

# Allow exact previously shipped helpers when a project predates streaming hashes.
def workflow_helper(base, name, digest):
    legacy_sha = LEGACY_ITERATION_SHA256 if name == 'b6_iteration' else None
    return verified_module('b6_workflow_'+name,local(base,name+'.py'),digest,name,legacy_sha)

def character_registry(base, project, cast_ids):
    """Load actual per-view painted puppets; an arm-length JSON is insufficient.

    Projects created before this contract retain their frozen legacy runtime.
    New initializations install this contract and must return the compositor's
    final RenderResult so its alpha checks concern the delivered frame.
    """
    contract=project.get('character_system')
    if contract is None:
        require(project.get('version',1)<2,'New B6 projects require the executable character-system contract')
        return None,{},None,[]
    require(contract.get('schema')=='b6-character-system/1','Unsupported character system')
    if contract.get('mode')=='locked-v90-performance':
        require(not project.get('bindings'),'A locked V90 performance cannot declare new character bindings')
        require(contract.get('reason'),'A legacy performance reuse needs an explicit scope reason')
        require(set(project.get('formats',{}))=={'16:9'} and project.get('duration')==7.5,
                'Legacy mode permits only the installed frozen 7.5s landscape source-reuse fixture')
        frozen={'scene':project['scene'],'native_plan':project['formats']['16:9'],
                'engine_manifest':'engine/manifest.json','source_fixture':'engine/project.json'}
        for label,rel in frozen.items():
            path=local(base,rel)
            digest=frozen_engine_manifest_sha(path) if label=='engine_manifest' else sha(path)
            require(digest==FROZEN_V90_EXAMPLE_SHA256[label],
                    'Frozen source-reuse '+label+' changed; new scenes require painted character packages')
        return None,{},None,list(frozen.values())
    require(contract.get('mode') in (None,'painted-puppet'),'Unknown character-system mode')
    registry_path=local(base,contract['registry']);registry=read(registry_path)
    require(registry.get('schema')=='b6-character-registry/1','Per-view character registry required')
    actors=registry.get('actors',[]);rigid=registry.get('rigid_cast',[])
    require(project.get('version',1)<2 or not rigid,'Version-2 rigid_cast exceptions are unsupported until actual pixel coverage is implemented')
    ids=[a['id'] for a in actors];rigid_ids=[a['id'] for a in rigid]
    require(len(ids+rigid_ids)==len(set(ids+rigid_ids)) and set(ids+rigid_ids)==set(cast_ids),'Character registry must cover native cast exactly once')
    require(all(a.get('reason') and a.get('source') for a in rigid),'Rigid painted extras require explicit intact-source exceptions')
    runtime_path=local(base,'b6_puppet.py')
    runtime=verified_module('b6_character_runtime',runtime_path,TRUSTED_PUPPET_RUNTIME_SHA256)
    characters={};files=[contract['registry'],'b6_puppet.py']
    for actor in actors:
        package_path=local(base,actor['package'].rstrip('/')+'/package.json')
        require(actor.get('views'),'Declare supported and tested character views')
        character=runtime.load_character(package_path.parent)
        require(set(actor['views']).issubset(character.views),'Unregistered character view')
        if project.get('version',1)>=2:
            require(character.binding_version>=2 and all(character.views[view].neck_attachment is not None for view in actor['views']),
                    'Version-2 projects require painted head/neck attachment mounts in every registered character view')
        characters[actor['id']]=character
        for asset in sorted(package_path.parent.rglob('*')):
            if asset.is_file():files.append(asset.relative_to(base).as_posix())
    for actor in rigid:files.append(actor['source'])
    return runtime,characters,registry,files

def asset_roles():
    helper=Path(__file__).with_name('b6_asset_roles.py')
    return verified_module('b6_asset_role_runtime',helper,TRUSTED_ASSET_ROLES_SHA256,'asset-role runtime')

def authored_process_scope(purpose):
    """Bound ordinary scene process launches, not hostile/native Python execution.

    Child decoders do not emit the parent's file-open audit events. Production
    media must therefore be prepared as declared local inputs before execution;
    only the trusted runner starts encoders/muxers outside this active scope.
    """
    state={'depth':0}
    if purpose=='production':
        def audit(event,args):
            launch=(event in {'subprocess.Popen','os.system','os.fork','os.forkpty',
                             'os.posix_spawn','os.startfile','os.startfile/2',
                             '_winapi.CreateProcess'} or
                    event.startswith(('os.exec','os.spawn')))
            if state['depth'] and launch:
                raise ValueError('Production authored scenes cannot launch subprocesses ('+event+
                                 '); preprocess media into project-local PNG inputs before rendering')
        sys.addaudithook(audit)
    @contextmanager
    def scope():
        state['depth']+=1
        try:yield
        finally:state['depth']-=1
    return scope

def caption_helper():
    helper=Path(__file__).with_name('caption_renderer.py')
    if not helper.exists():helper=Path(__file__).with_name('b6_caption.py')
    return verified_module('b6_caption_runtime',helper,TRUSTED_CAPTION_RUNTIME_SHA256,'caption runtime')

# Installed references are compared by exact path and digest. The portable
# renderer has the same two role contracts as art-brief and verify-art.
B6_ART_ANCHORS = {
    "character": {
        "assets/b6/reference/approved-character-v21b.png": "1437e6ac129d6d8dbd38b38b6142a0c2e99552a8913989034a3fc2dbd9b2c7da"
    },
    "plate": {
        "assets/b6/paint/hotel-panorama.png": "b1071cdd85f08ba06dd6137d6ddf4bf7b933d872b0f64387cf2d60b49b77ade8",
        "assets/b6/paint/paris-panorama.png": "add28a0940ba591573103edf37ab0640346463e336bd424b5cf3d8a136bbb35f"
    }
}


def check_face_review(base, receipt, data):
    """Validate the evidence of an actual visual decision, never infer it from alpha or file size."""
    report, sheet = receipt+'.face.json', receipt+'.face.png'
    require((Path(base)/report).is_file(), 'B6 face review missing. Run scripts/b6-face-review.mjs before layering')
    r = read(local(base,report))
    ref = next(iter(B6_ART_ANCHORS['character'].values()))
    require(r.get('schema')=='b6-face-review-v1' and ref in data['reference_sha256']
            and r.get('v21b_sha256')==ref and r.get('receipt_sha256')==sha(local(base,receipt))
            and r.get('source_sha256')==data['output']['sha256']
            and r.get('layer_sha256')==data.get('prepared',data['output'])['sha256']
            and r.get('sheet_sha256')==sha(local(base,sheet)), 'B6 face review evidence changed')
    require(r.get('decision')=='pass', 'B6 face review pending or returned for revision')
    require(isinstance(r.get('reviewer'),str) and r['reviewer'].strip(), 'B6 face reviewer missing')
    def valid_box(box):
        return (isinstance(box,list) and len(box)==4 and all(type(v) is int and v>=0 for v in box)
                and min(box[2:])>=16)
    files=[report,sheet]
    if r.get('mode')=='part':
        require(data['prompt'].split('\n\n')[-1].startswith('FACELESS PART: ') and r.get('face') is None,
                'B6 part exemption requires a declared faceless part')
        fields=['part_scope','identity','pose']
    else:
        require(r.get('mode') in ('design','repeat') and valid_box(r.get('face')), 'B6 face crop or role missing')
        fields=['cheeks','jaw','neck','eyes','identity','pose']
        if r['mode']=='repeat':
            path=r.get('identity_path')
            require(valid_box(r.get('identity_face')) and isinstance(path,str)
                    and any(ref.get('scope')=='project' and ref.get('path')==path and digest==r.get('identity_sha256')
                            for ref,digest in zip(data['references'],data['reference_sha256']))
                    and sha(local(base,path))==r.get('identity_sha256'),'B6 same-character reference missing or changed')
            files.append(path)
        else:
            require(not any(a.get('scope')=='project' for a in data['references']),
                    'B6 additional face reference requires repeat review')
    if 'prepared' in data:
        fields.append('cutout')
    seen=set()
    for key in fields:
        item=r.get('checks',{}).get(key,{})
        note=item.get('observed') if isinstance(item,dict) else None
        require(isinstance(note,str) and len(note.strip())>=5 and item.get('result')=='pass'
                and note.strip() not in seen, 'B6 face check pending, failed or lacks distinct evidence: '+key)
        seen.add(note.strip())
    return files


def art_inputs(base, project, current):
    # Keep the local runner portable. The approved design board is comparison
    # material. Its digest belongs in the receipt, never in the scene inputs.
    files=[]
    for entry in project.get('art_results',[]):
        require(isinstance(entry,dict) and entry.get('role') in ('character','plate'),'B6 image role required')
        receipt=entry.get('receipt')
        require(receipt and entry.get('path') in current,'B6 art result must bind a current story or character file')
        data=read(local(base,receipt))
        require(data.get('schema')=='b-image-result-v1' and data.get('style')=='B6' and data.get('asset')==entry['role'],
                'B6 image result role mismatch')
        require(data.get('tool') in ('imagegen','openai','gemini','apimart','comfyui','other_image_model')
                and str(data.get('result_id') or '').strip(),'B6 missing tool or result ID')
        expected=B6_ART_ANCHORS[entry['role']]
        hashes=data.get('reference_sha256')
        require(isinstance(hashes,list) and isinstance(data.get('prompt'),str) and
                hashlib.sha256(data['prompt'].encode()).hexdigest()==data.get('prompt_sha256'),
                'B6 invalid image prompt or attachment list')
        require(set(expected.values()).issubset(hashes),
                'B6 missing required '+entry['role']+' artwork. See the current B6 art-brief.')
        output=data['output']
        require(sha(local(base,output['path']))==output['sha256'] and output['sha256'] not in hashes,
                'B6 image result changed')
        if 'prepared' in data:
            p=data['prepared']
            require(entry['role']=='character' and p['path']==entry['path'] and p['path']!=output['path']
                    and not p['path'].endswith('.review.png') and p['evidence']==p['path']+'.prep.json'
                    and sha(local(base,p['path']))==p['sha256'] and p['sha256'] not in hashes
                    and sha(local(base,p['evidence']))==p['evidence_sha256'],'B6 preparation changed')
            proof=read(local(base,p['evidence']))
            require(proof.get('schema')=='b-prep-v1' and proof.get('operation')=='cutout'
                    and proof.get('style')=='B6' and proof.get('asset')=='character' and proof.get('issues')==[]
                    and proof.get('source_sha256')==output['sha256'] and proof.get('sha256')==p['sha256'],
                    'B6 unmatched or flagged preparation')
            files.extend([output['path'],p['evidence']])
        else:
            require(output['path']==entry['path'],'B6 image result changed')
        files.append(receipt)
        refs=data.get('references')
        require(isinstance(refs,list) and len(refs)==len(data['reference_sha256']),'B6 attachment count mismatch')
        for ref,digest in zip(refs,data['reference_sha256']):
            if ref.get('scope')=='skill':
                require(ref.get('path') in expected and expected[ref['path']]==digest,
                        'B6 wrong installed reference for '+entry['role'])
            else:
                require(ref.get('scope')=='project','B6 attachment scope mismatch')
                require(sha(local(base,ref['path']))==digest,'B6 image reference changed')
                files.append(ref['path'])
        if entry['role']=='character' and (project.get('version',1)>=2 or data['prompt'].startswith('B6 V21b character construction.')):
            files.extend(check_face_review(base,receipt,data))
    return files


def load(base,ratio):
    base=Path(base).resolve()
    p=read(base/'project.json')
    require(p['style']=='B6' and p['renderer']=='b6-production-v1','Wrong production renderer')
    require(ratio in p['formats'],'Choose one authored native --ratio')
    require(p['stage']=='authored','Skill agent must author story/art/native scenes/audio; initialization alone is not a video')
    require(isinstance(p['duration'],(int,float)) and math.isfinite(p['duration']) and p['duration']>0 and p['fps']==30,'Actual duration and 30fps required')
    plan=read(local(base,p['formats'][ratio]));w,h=plan['width'],plan['height'];rw,rh=map(int,ratio.split(':'))
    require(plan['native_design']==ratio and plan['ratio']==ratio and w%2==h%2==0 and w>=64 and h>=64 and abs(w/h-rw/rh)<.001,'Separate native layout required')
    caption_helper().validate_profile(plan.get('caption'),ratio,w,h,base)
    end=0
    for shot in plan['shots']:
        require(abs(shot['start']-end)<1e-6 and shot['end']>end,'Shot gaps/overlap')
        require(all(shot.get(k) for k in ['id','composition','action','camera','transition']),'Authored composition, action, camera and transition required')
        require(shot['end']-shot['start']>=.9 or shot.get('short_cut_reason'),'Unexplained flash cut')
        end=shot['end']
    require(abs(end-p['duration'])<1/30,'Native shot plan must cover actual duration')
    require(isinstance(plan.get('cast_inventory'),list),'Explicit native cast_inventory required, including painted background cast; [] only for genuinely unpeopled footage')
    cast_ids=[];shot_ids={shot['id'] for shot in plan['shots']}
    for actor in plan['cast_inventory']:
        ident=actor.get('id')
        require(isinstance(ident,str) and ident.strip() and ident not in cast_ids and actor.get('role','').strip()
                and actor.get('shot_ids') and len(actor['shot_ids'])==len(set(actor['shot_ids']))
                and set(actor['shot_ids']).issubset(shot_ids),'Invalid native cast_inventory actor/shot coverage')
        cast_ids.append(ident)
    cues=read(local(base,p['captions']));last=0
    for c in cues:
        require(last<=c['start']<c['end']<=p['duration']+.001 and c['text'].strip() and '\n' not in c['text'],'Ordered single-line semantic captions required');last=c['end']
    require(' '.join(c['text'] for c in cues)==read(local(base,p['story']))['narration'],'Caption text differs from exact narration')
    require(p['voice'] and p['voice'].get('speed',1)==1,'Actual original-speed mixed audio required')
    audio=local(base,p['voice']['path']);require(sha(audio)==p['voice']['sha256'],'Voice fingerprint changed')
    meta=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(audio)]))
    require(any(s['codec_type']=='audio' for s in meta['streams']) and abs(float(meta['format']['duration'])-p['duration'])<.12,'Full audio duration differs from project')
    files=['project.json','run.py','caption_renderer.py',p['scene'],p['story'],p['captions'],p['voice']['path'],p['formats'][ratio],plan['caption']['font_file'],*p.get('inputs',[])]
    comparison_reference=None
    if p.get('quality_target'):
        files.extend(['motion_review.py','b6_space.py'])
        files.append(p['quality_target'])
        target=read(local(base,p['quality_target']))
        require(sha(local(base,target['reference']['path']))==target['reference']['sha256'],'Locked motion reference changed')
        comparison_reference=target['reference']['path']
        files.append(comparison_reference)
    if p.get('bindings'):files.append(p['bindings'])
    roles=asset_roles()
    purpose=roles.classify(p,sha(local(base,p['scene'])))
    # Inventory package bytes before importing/validating their runtime. In
    # particular, relabelled demo art cannot hide behind a different filename.
    declared_character_files=[]
    contract=p.get('character_system',{})
    if contract.get('registry'):
        declared=read(local(base,contract['registry']))
        for actor in declared.get('actors',[]):
            package=local(base,actor['package'].rstrip('/')+'/package.json')
            declared_character_files.extend(f.relative_to(base).as_posix() for f in package.parent.rglob('*') if f.is_file())
    # The locked quality movie is permitted for COMPARISON, never an art input.
    story_inputs=[f for f in files if f!=comparison_reference or f in p.get('inputs',[])]
    protected=roles.audit_inputs(base,[*story_inputs,*declared_character_files],purpose)
    puppet_runtime,character_packages,registry,character_files=character_registry(base,p,cast_ids)
    files.extend(character_files)
    files.extend(art_inputs(base,p,set(files)))
    files.append('b6_asset_roles.py')
    for helper in ['b6_actions.py','b6_iteration.py','b6_character_preflight.py']:
        if (base/helper).is_file():files.append(helper)
    # Validation checks data/hashes only. Authored modules are imported after --trusted-code.
    manifest=read(local(base,'engine/manifest.json'))
    required_font_license_files(base/'engine',manifest)
    for rel,digest in manifest['files'].items():
        require(sha(local(base,'engine/'+rel))==digest,'Locked engine changed: '+rel)
    ep=read(local(base,'engine/project.json'));eb=read(local(base,'engine/'+ep['bindings']));ef=sha(base/'engine/manifest.json')
    if p.get('bindings'):
        contract=read(local(base,p['bindings']))
        require(len(contract['coverage'])==round(p['duration']*30) and len(contract['leg_coverage'])==len(contract['coverage']),'New action needs complete per-frame limb inventory')
    digests={f:sha(local(base,f)) for f in sorted({resource_key(f) for f in files})};digests['engine/manifest.json']=ef
    fingerprint=hashlib.sha256(json.dumps(digests,sort_keys=True).encode()).hexdigest()
    return SimpleNamespace(purpose=purpose,protected_inputs=protected,project=p,plan=plan,cues=cues,audio=audio,fingerprint=fingerprint,inputs=digests,engine_project=ep,engine_bindings=eb,base=base,ratio=ratio,puppet_runtime=puppet_runtime,character_packages=character_packages,character_registry=registry)

def authored_contacts(scene, frame, contract):
    """New scenes provide their own prop endpoints, never inherited V90 logs."""
    import numpy as np
    require(callable(getattr(scene,'contacts',None)), 'New scene must expose independently projected prop contacts')
    require('contact_coverage' in contract and len(contract['contact_coverage'])==len(contract['coverage']), 'New scene needs complete prop-contact coverage')
    rows=scene.contacts()
    require(sorted(r['name'] for r in rows)==contract['contact_coverage'][frame], 'Missing, duplicated or unexpected authored prop contact')
    errors=[]
    for r in rows:
        hand=np.asarray(r['hand'],float);grip=np.asarray(r['grip'],float)
        require(hand.shape==grip.shape==(2,) and np.isfinite(hand).all() and np.isfinite(grip).all(), 'Nonfinite authored prop contact')
        error=float(np.linalg.norm(hand-grip))
        require(error<.5, 'Authored prop grip disconnected: '+r['name'])
        errors.append(error)
    return errors

def frame_contacts(engine, scene, frame, contract):
    # A composite may reuse draw() for its background while adding new props.
    # Its own inventory must cover those contacts, not the old performance log.
    if engine.context.project.get('bindings') or not engine.used_source_draw:
        return authored_contacts(scene,frame,contract)
    return engine.context.engine_runtime.check_contacts(engine.scene)

def caption_sidecars(out, cues, start, end):
    def stamp(seconds, separator):
        ms=round(seconds*1000);hours,ms=divmod(ms,3600000);minutes,ms=divmod(ms,60000);seconds,ms=divmod(ms,1000)
        return f'{hours:02}:{minutes:02}:{seconds:02}{separator}{ms:03}'
    visible=[{**cue,'start':max(start,cue['start'])-start,'end':min(end,cue['end'])-start} for cue in cues if cue['end']>start and cue['start']<end]
    srt=[];vtt=['WEBVTT\n']
    for i,cue in enumerate(visible,1):
        srt.append(f"{i}\n{stamp(cue['start'],',')} --> {stamp(cue['end'],',')}\n{cue['text']}\n")
        vtt.append(f"{stamp(cue['start'],'.')} --> {stamp(cue['end'],'.')}\n{cue['text']}\n")
    (out/'captions.srt').write_text('\n'.join(srt));(out/'captions.vtt').write_text('\n'.join(vtt))

class Engine:
    def __init__(self,c):
        c.engine_runtime=module('b6_locked_runtime',c.base/'engine/run.py')
        self.context=c;self.scene=c.engine_runtime.import_scene(c.base/'engine',c.engine_project,c.engine_bindings)
        self.b=self.scene.b;self.rig=self.scene.rig;self.source_frame=None;self.used_source_draw=False
        if c.project.get('bindings'):
            self.rig.BINDINGS={k:self.rig.Binding(v['character'],tuple(map(tuple,v['pins'])),tuple(v['lengths']),v['hand_style']) for k,v in read(c.base/c.project['bindings'])['profiles'].items()}
        self.original_caption=self.scene.m.caption;self.original_camera=self.scene.m.booth_camera
        self.scene.m.caption=lambda im,t:im
    def draw(self,source_time,camera=None):
        require(getattr(self.context,'purpose','production')=='example-reproduction' and self.context.project.get('character_system',{}).get('mode')=='locked-v90-performance','Frozen V90 source draw is example reproduction only; author a new-story scene with painted puppets')
        require(0<=source_time<20,'Reusable performance outside source range')
        require(self.context.ratio=='16:9','V90 performances need a newly staged portrait scene; no crop/stretch fallback')
        if camera is not None:
            require(6.6<=source_time<9 or 13.7<=source_time<18.7333333333,'Camera override is calibrated for booth world only')
            require(len(camera)==3 and all(math.isfinite(x) for x in camera) and camera[2]>0,'Finite uniform camera required')
            import numpy as np
            self.scene.m.booth_camera=lambda t:('authored-booth-camera',np.array(camera))
        else:self.scene.m.booth_camera=self.original_camera
        self.source_frame=round(source_time*30);self.used_source_draw=True
        return self.scene.draw(source_time)

def framing_review(rendered, bounds=None):
    """Advisory only. Intentional close-ups and negative space require a visual check."""
    flags = []
    for arm in rendered.qa["arms"]:
        if not arm["root_in_frame"] and arm["wrist_in_frame"]:
            flags.append(["wrist_without_shoulder", arm["limb_id"]])
    if bounds:
        x0,y0,x1,y1 = bounds
        for actor in rendered.qa["actors"]:
            area=actor.get("head_screen_bounds")
            if area and x0<area[2] and area[0]<x1 and y0<area[3] and area[1]<y1:
                flags.append(["caption_near_head", actor["actor_id"]])
        for key,mask in rendered.part_masks.items():
            if (key.startswith('prop:') or key.endswith((':hand', ':foot'))) and (mask[y0:y1,x0:x1]>32).any():
                flags.append(["caption_near_action", key])
    return flags


def probe_indices(shots, events, count):
    """Frame on each side of a cut, and three frames around each action time."""
    points = {0, count-1}
    for shot in shots[1:]:
        first = math.ceil(30 * shot['start'])
        # Match the exact actor inventory predicate, including floating-point cuts.
        if (first-1)/30 >= shot['start']:
            first -= 1
        points.update((first-1, first))
    require(isinstance(events, str) and events.strip(), 'Specify camera extremes and contacts as --events seconds,seconds')
    for token in events.split(','):
        t = float(token)
        require(math.isfinite(t) and 0 <= t < count/30, 'Event outside timeline')
        mid = min(count-1, round(30*t))
        points.update((mid-1, mid, mid+1))
    return sorted(i for i in points if 0 <= i < count)


def run(a):
    began=time.perf_counter();base=Path(a.project).resolve()
    probing = a.command == 'probe'
    require(probing or getattr(a,'events',None) is None,'Use --events only with the sparse probe')
    if a.command=='preflight':
        # Runs before narration, captions or the scene are authored. No authored
        # Python is imported; use the same pinned package/alpha validator.
        runtime=verified_module('b6_preflight_puppet',local(base,'b6_puppet.py'),TRUSTED_PUPPET_RUNTIME_SHA256)
        helper=workflow_helper(base,'b6_character_preflight',TRUSTED_PREFLIGHT_SHA256)
        required=read(local(base,a.required_views)) if getattr(a,'required_views',None) else None
        result=helper.preflight_project(base,runtime_module=runtime,required_views=required)
        require(result['technical_pass'],'Character preflight failed: '+json.dumps(result,ensure_ascii=False))
        return result
    c=load(base,a.ratio);p=c.project;loaded=time.perf_counter()
    if a.command=='plan-iteration':
        require(a.report,'Choose the predecessor --report for change comparison')
        return workflow_helper(base,'b6_iteration',TRUSTED_ITERATION_SHA256).iteration_plan(c,a.report)
    if a.command in ('approve','render'):
        require(c.purpose=='production','B6 '+c.purpose+' is technical-only / example-only: review text or deleted fixture flags cannot authorize a new-story finished export')
    if a.command=='validate':return {'purpose':c.purpose,'delivery_ready':False,'protected_inputs':c.protected_inputs,'valid':True,'renderer':p['renderer'],'fingerprint':c.fingerprint,'ratio':a.ratio,'duration':p['duration']}
    def motion_review():
        helper=Path(__file__).with_name('motion_review.py')
        if not helper.exists():helper=Path(__file__).with_name('b6_motion_review.py')
        require(helper.exists(),'Install the B6 motion-review helper before creative review')
        return verified_module('b6_motion_review_helper',helper,TRUSTED_MOTION_REVIEW_SHA256,'motion-review runtime',LEGACY_MOTION_REVIEW_SHA256)
    if a.command=='review-pack':
        require(a.report,'Choose the actual encoded preview --report')
        return motion_review().build_pack(c,a.report,a.output,a.review)
    if a.command=='check-review':
        require(a.review,'Choose the completed --review motion-review.json')
        return motion_review().validate_review(c,a.review,a.report)
    if a.command=='approve':
        require(a.report and a.note.strip(),'Actual user-reviewed report and genuine approval note required')
        r=read(local(base,a.report));video=local(base,r['video'])
        require(r.get('kind')=='preview' and not r.get('technical_fixture') and r['fingerprint']==c.fingerprint and r['video_sha256']==sha(video) and r['ratio']==a.ratio,'Reviewed preview/source changed or is technical-only')
        require(a.review,'Creative motion review required before recording user approval: --review motion-review.json')
        reviewed=motion_review().validate_review(c,a.review,a.report)
        target=base/f"approval-{a.ratio.replace(':','x')}.json"
        record={'fingerprint':c.fingerprint,'video':r['video'],'video_sha256':sha(video),'motion_review':reviewed,'note':a.note}
        if target.exists():
            history=base/'approvals';history.mkdir(exist_ok=True)
            previous=history/f'{target.stem}-{sha(target)}.json'
            if not previous.exists():shutil.copyfile(target,previous)
            record['supersedes']=previous.relative_to(base).as_posix()
        save(target,record);return {'approval':str(target)}
    require(a.trusted_code,'Inspect authored source, then allow --trusted-code')
    start=round(a.start*30);end=round((a.start+(a.seconds if a.seconds is not None else p['duration']-a.start))*30)
    require(0<=start<end<=round(p['duration']*30),'Invalid authored timeline range')
    indices = range(start,end)
    if probing:
        require(start == 0 and a.seconds is None and a.start == 0, 'Probe uses absolute story times, omit --start and --seconds')
        require(c.purpose=='production' and c.puppet_runtime is not None, 'Use the current production cast. Example and diagnostic actors cannot serve as new-story probes')
        indices = probe_indices(c.plan['shots'], a.events, end)
    if a.command=='render':
        approval_path=base/f"approval-{a.ratio.replace(':','x')}.json"
        require(approval_path.is_file(),'Missing user approval: '+str(approval_path)+
                '. Preview remains available without approval. Complete preview, review-pack and check-review; '
                'after genuine user approval, record it with approve --report ... --review ... --note "..." before render.')
        approval=read(approval_path)
        require(approval['fingerprint']==c.fingerprint and approval['video_sha256']==sha(local(base,approval['video'])),'User-reviewed preview changed')
        reviewed=approval.get('motion_review',{})
        require(reviewed.get('review') and sha(local(base,reviewed['review']))==reviewed.get('sha256'),'Creative review missing/changed since user approval')
        motion_review().validate_review(c,reviewed['review'])
        start,end=0,round(p['duration']*30)
        indices=range(start,end)
    require(a.command not in ('preview','draft') or end-start<=1800,'Preview at most 60 seconds')
    draft=a.command=='draft'
    iteration=workflow_helper(base,'b6_iteration',TRUSTED_ITERATION_SHA256) if (base/'b6_iteration.py').is_file() else None
    require(not draft or iteration is not None,'Draft requires the portable iteration helper; initialize with the updated Skill')
    if iteration is not None:
        c.viewport=iteration.RenderViewport.from_plan(c.plan,scale=getattr(a,'draft_scale',.5) if draft else 1.)
    if (base/'b6_actions.py').is_file():
        c.actions=workflow_helper(base,'b6_actions',TRUSTED_ACTIONS_SHA256)
    out=(base/a.output).resolve();require(out.is_relative_to(base) and not out.exists(),'Choose a fresh project-local output directory')
    c.engine_runtime=module('b6_locked_runtime',base/'engine/run.py')
    reads,outside=c.engine_runtime.resource_audit(base)
    # New-story frames never receive the old source performance or its art objects.
    # Keep the complete engine on disk for explicit reproduction and implementation reference.
    e=Engine(c) if c.purpose=='example-reproduction' and p.get('character_system',{}).get('mode')=='locked-v90-performance' else None
    if e is not None:c.engine=e
    scene_scope=authored_process_scope(c.purpose)
    roles=asset_roles()
    read_scope=roles.actual_reads_scope(base,reads,c.purpose)
    with scene_scope(),read_scope():
        if hasattr(c,'actions'):c.space=module('b6_project_space',local(base,'b6_space.py'))
        scene=module('b6_authored_scene',local(base,p['scene']))
    require(not draft or callable(getattr(scene,'draft_frame',None)),
            'True low-resolution draft needs scene.draft_frame(t, context) using context.viewport; no silent native-render/downscale fallback')
    draw_frame=scene.draft_frame if draft else scene.frame
    checked_reads=set()
    def check_story_reads():
        fresh={resource_key(rel) for rel in reads}-checked_reads
        # Output data is not a production input; compare-only references read by
        # scene code ARE inputs here and cannot become a background/video layer.
        source=[rel for rel in fresh if not rel.startswith(out.relative_to(base).as_posix()+'/')]
        roles.audit_inputs(base,source,c.purpose)
        checked_reads.update(fresh)
    from PIL import Image,ImageDraw
    import numpy as np
    out.mkdir(parents=True);native_w,native_h=c.plan['width'],c.plan['height']
    w,h=c.viewport.size if iteration is not None else (native_w,native_h)
    thumb_indices=set(indices[::max(1,math.ceil(len(indices)/48))])|{indices[-1]} if probing else set(np.linspace(start,end-1,12,dtype=int))
    thumbs=[];arms=legs=0;maxcontact=0;framing=[]
    captions=caption_helper();caption_raster=captions.CaptionRenderer(base,a.ratio,native_w,native_h,c.plan['caption']);caption_observations={};draft_captions={}
    timings={'load_seconds':loaded-began,'setup_seconds':time.perf_counter()-loaded,'scene_seconds':0.,'validation_seconds':0.,'caption_seconds':0.,'encoder_write_seconds':0.,'mux_seconds':0.}
    encoder=None
    if a.command in ['preview','render','draft']:
        encoder=subprocess.Popen(['ffmpeg','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r','30','-i','-','-an','-c:v','libx264','-preset','ultrafast' if draft else 'fast','-crf','23' if draft else '18','-pix_fmt','yuv420p',str(out/'silent.mp4')],stdin=subprocess.PIPE,stderr=open(out/'encode.log','w'))
    try:
        with open(out/'limb-frames.jsonl','w') as log:
            for i in indices:
                t=i/30
                if e is not None:e.used_source_draw=False;e.source_frame=None;e.rig.reset(i)
                tick=time.perf_counter()
                with scene_scope(),read_scope():
                    try:
                        rendered=draw_frame(t,c)
                    except (ValueError, RuntimeError, AssertionError) as error:
                        if not probing:
                            raise
                        raise ValueError(f'B6 probe frame {i} ({t:.3f}s). Check camera crop and active cast. {error}') from error
                timings['scene_seconds']+=time.perf_counter()-tick;tick=time.perf_counter()
                check_story_reads()
                if c.puppet_runtime is not None:
                    require(isinstance(rendered,c.puppet_runtime.RenderResult),'Character-system scenes must return the final painted RenderResult, including all foreground occluders')
                    visible_shots={s['id'] for s in c.plan['shots'] if s['start']<=t<s['end']}
                    active={a['id'] for a in c.plan['cast_inventory'] if visible_shots.intersection(a['shot_ids'])}
                    expected=active.intersection(c.character_packages)
                    try:
                        c.puppet_runtime.validate_render_result(rendered,expected_actor_ids=expected)
                    except (ValueError, RuntimeError, AssertionError) as error:
                        if not probing:
                            raise
                        raise ValueError(f'B6 probe frame {i} ({t:.3f}s), cast {sorted(expected)}. {error}') from error
                    require(rendered.qa['frame_index']==i,'Stale character evidence')
                    declared={a['id']:a for a in c.character_registry['actors']}
                    for actor in rendered.qa['actors']:
                        ident=actor['actor_id'];character=c.character_packages[ident]
                        require(actor['package_fingerprint']==character.fingerprint and actor['character_id']==character.character_id,'Rendered actor differs from registered painted package: '+ident)
                        require(actor['view_id'] in declared[ident]['views'],'Rendered unregistered character view: '+ident)
                    im=rendered.beauty.convert('RGB');qa=rendered.qa
                    frame_arms=qa['arms'];frame_legs=qa['legs'];contacts=qa.get('contact_errors',[])
                    require(not qa.get('errors'),'Visible character checks failed')
                    maxcontact=max([maxcontact,*contacts]);arms+=len(frame_arms);legs+=len(frame_legs)
                    log.write(json.dumps({'frame':i,'character_system':'b6-puppet/1',**qa})+'\n')
                else:
                    require(e is not None,'New-story production requires the painted-puppet RenderResult, not old source imagery or numeric-only bindings')
                    im=rendered.convert('RGB')
                    if p.get('character_system',{}).get('mode')=='locked-v90-performance':
                        require(e.used_source_draw,'The legacy exception permits only the locked source performance, not new cast/actions')
                    require(e.used_source_draw or p.get('bindings'),'New action requires a project-local reviewed coverage/binding contract')
                    contract=read(base/p['bindings']) if p.get('bindings') else c.engine_bindings
                    fi=i if p.get('bindings') else e.source_frame
                    c.engine_runtime.check_arms(e.rig.RECORDS,fi,contract);c.engine_runtime.check_legs(e.rig.LEGS,contract,fi)
                    contacts=frame_contacts(e,scene,i,contract)
                    maxcontact=max([maxcontact,*contacts]);arms+=len(e.rig.RECORDS);legs+=len(e.rig.LEGS)
                    log.write(json.dumps({'frame':i,'performance_frame':e.source_frame,'arms':e.rig.RECORDS,'legs':e.rig.LEGS,'contacts':contacts})+'\n')
                require(im.size==(w,h),'Scene must render at requested viewport dimensions; no automatic crop/stretch')
                timings['validation_seconds']+=time.perf_counter()-tick;tick=time.perf_counter()
                if c.purpose!='production':
                    badge='B6 DIAGNOSTIC - NOT A FINISHED STORY' if c.purpose=='diagnostic' else 'B6 EXAMPLE REPRODUCTION - NOT A NEW STORY'
                    overlay=ImageDraw.Draw(im);overlay.rectangle((0,0,w,28),fill='#392f2f');overlay.text((8,7),badge,fill='#fff0c5')
                cue=next((q for q in c.cues if q['start']<=t<q['end']),None)
                if cue:
                    if draft:
                        if cue['text'] not in draft_captions:
                            layer,bounds=caption_raster.raster(cue['text'])
                            draft_captions[cue['text']]=(layer.resize((w,h),Image.Resampling.LANCZOS),bounds)
                        layer,native_bounds=draft_captions[cue['text']];im.paste(layer,(0,0),layer)
                        bounds=[round(v*c.viewport.scale,3) for v in native_bounds]
                    else:bounds=caption_raster.draw(im,cue['text'])
                    key=(cue['start'],cue['end'],cue['text'])
                    caption_observations[key]={**cue,'raster_bounds':bounds}
                if c.puppet_runtime is not None and not draft:
                    flags=framing_review(rendered,bounds if cue else None)
                    if flags:
                        framing.append(dict(frame=i,flags=flags))
                if draft:
                    overlay=ImageDraw.Draw(im);overlay.rectangle((0,0,w,22),fill='#392f2f');overlay.text((6,5),'B6 DRAFT - NOT FOR FINAL REVIEW',fill='#fff0c5')
                timings['caption_seconds']+=time.perf_counter()-tick;tick=time.perf_counter()
                if encoder:encoder.stdin.write(im.tobytes())
                timings['encoder_write_seconds']+=time.perf_counter()-tick
                if probing or i in thumb_indices:
                    im.save(out/f'frame-{i:04}.png')
                if i in thumb_indices:
                    thumbs.append((t,im.resize((320,round(320*h/w)))))
                if (i-start)%60==0:print(json.dumps({'checked_frame':i,'total':end-start}),flush=True)
        if encoder:
            encoder.stdin.close();require(encoder.wait()==0,'Video encoder failed')
            tick=time.perf_counter()
            subprocess.run(['ffmpeg','-v','error','-i',str(out/'silent.mp4'),'-ss',str(start/30),'-i',str(c.audio),'-map','0:v:0','-map','1:a:0','-t',str((end-start)/30),'-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',str(out/'preview.mp4')],check=True)
            timings['mux_seconds']=time.perf_counter()-tick
            (out/'silent.mp4').unlink()
    finally:
        if encoder and encoder.poll() is None:encoder.kill();encoder.wait()
    tileh=thumbs[0][1].height+24;board=Image.new('RGB',(1280,math.ceil(len(thumbs)/4)*tileh),'#f3e8da');d=ImageDraw.Draw(board)
    for j,(t,im) in enumerate(thumbs):x=j%4*320;y=j//4*tileh;board.paste(im,(x,y+24));d.text((x+6,y+5),f'{t:.2f}s',fill='#382b28')
    board.save(out/'contact-sheet.jpg',quality=95)
    if probing:
        # Never emit a continuous report, approval target or delivery media for sparse samples.
        project_reads=check_resource_reads(reads,c.inputs,out.relative_to(base))
        result=dict(kind='probe',indices=indices,checked_frames=len(indices),ratio=a.ratio,
                    framing_review=framing,fingerprint=c.fingerprint,reviewable=False,delivery_ready=False,
                    max_prop_contact_error_px=maxcontact, purpose=c.purpose,
                    sheet_indices=sorted(thumb_indices),scope='Selected native frames only. Inspect the contact sheet and run the full preview.')
        save(out/'probe.json',result)
        save(out/'resource-audit.json',{'project_reads':sorted(project_reads),'external_media_reads':sorted(outside)})
        return result
    caption_sidecars(out,c.cues,start/30,end/30)
    project_reads=check_resource_reads(reads,c.inputs,out.relative_to(base))
    result={'status':'automated_checks_passed_pending_visual_and_user_review','kind':a.command,'technical_fixture':c.purpose!='production','purpose':c.purpose,'delivery_ready':False,'protected_inputs':c.protected_inputs,'ratio':a.ratio,'fingerprint':c.fingerprint,'checked_frames':end-start,'arm_poses_checked':arms,'straight_legs_checked':legs,'max_prop_contact_error_px':maxcontact,'external_media_reads':sorted(outside),'voice_speed':1,'new_story_acceptance':'not implied by reusing a tested performance'}
    result['framing_review']=framing
    result.update(time_range={'start':start/30,'end':end/30},technical_status='pass',creative_status='pending_actual_playback_and_source_review',user_acceptance='not_inferred',review_required='review-pack then check-review; numeric QC never certifies motion quality')
    result.update(inputs=dict(c.inputs),caption_cues=c.cues,render_profile='draft-viewport-v1' if draft else 'native',dimensions=[w,h],native_dimensions=[native_w,native_h],fps=30,reviewable=not draft)
    timings['total_seconds']=time.perf_counter()-began;result['timings']={k:round(v,4) for k,v in timings.items()}
    if draft:
        result.update(status='draft_only_not_formal_quality_evidence',creative_status='not_assessed_draft',review_required='Native preview plus unchanged 35-item motion/AV review required; draft cannot be approved')
    result['caption_sidecars']=[str((out/name).relative_to(base)) for name in ['captions.srt','captions.vtt']]
    result['draft_caption_observations' if draft else 'caption_contract']=captions.contract(c.plan['caption'],base/'caption_renderer.py',base/c.plan['caption']['font_file'],sha(base/p['captions']),list(caption_observations.values()))
    if encoder:result.update(video=str((out/'preview.mp4').relative_to(base)),video_sha256=sha(out/'preview.mp4'))
    save(out/'report.json',result);save(out/'resource-audit.json',{'project_reads':sorted(project_reads),'external_media_reads':sorted(outside)})
    return result

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('command',choices=['validate','probe','frames','draft','preflight','plan-iteration','preview','review-pack','check-review','approve','render']);ap.add_argument('project');ap.add_argument('--ratio',required=True,choices=['16:9','9:16']);ap.add_argument('--trusted-code',action='store_true');ap.add_argument('--start',type=float,default=0);ap.add_argument('--seconds',type=float);ap.add_argument('--output',default='outputs/preview-01');ap.add_argument('--report');ap.add_argument('--review');ap.add_argument('--note',default='');ap.add_argument('--draft-scale',type=float,choices=[.5,.75],default=.5);ap.add_argument('--required-views')
    ap.add_argument('--events')
    print('\nRESULT '+json.dumps(run(ap.parse_args()),ensure_ascii=False))
