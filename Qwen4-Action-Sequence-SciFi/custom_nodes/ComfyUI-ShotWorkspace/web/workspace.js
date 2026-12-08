import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

const KEYS = ["subject_definitions", "summary", "retention_analysis", "detailed_description", "overall_soundscape", "non_diegetic_music"];
const SECTION_NAMES = ["Subject definitions", "Summary", "Continuity notes", "Action and camera", "Sound", "Music"];
const uid = () => {
  if (typeof globalThis.crypto?.randomUUID === "function") return globalThis.crypto.randomUUID();
  // randomUUID requires a secure context; getRandomValues also works on LAN/Tailscale HTTP.
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};
const clone = (v) => JSON.parse(JSON.stringify(v));
const fresh = (n) => ({ id: uid(), title: `Shot ${n}`, brief: "", authoring_mode: "shot_description", duration_s: 5, width: 704, height: 480, refs: [] });
const authoringMode = shot => shot.authoring_mode!==undefined ? shot.authoring_mode : (shot.action_plan_required || shot.action_plan!=null ? 'action_sequence' : 'shot_description');
const refinementStage = shot => authoringMode(shot)==='action_sequence'?'action_sequence':'description_refine';

function basis(state, shot) {
  return { title: shot.title || "", brief: shot.brief || "", duration_s: Number(shot.duration_s), width: Number(shot.width), height: Number(shot.height),
    references: shot.refs.map((r, i) => {
      const a = state.assets.find((a) => a.id === r.asset_id);
      if (!a) throw Error("A selected asset is missing.");
      return { picture_index: i + 1, asset_id: a.id, name: a.name || "", image: a.image || "", description: a.description || "", role: r.role || "reference", binding_notes: r.notes || "" };
    }), continuity: shot.continuity || { mode: "off" }, ...(shot.authoring_mode!==undefined?{authoring_mode:shot.authoring_mode}:{}), ...(shot.dialogue?{dialogue:shot.dialogue}:{}), ...(authoringMode(shot)==='action_sequence'&&shot.action_plan?{action_plan:{starting_state:shot.action_plan.starting_state,beats:shot.action_plan.beats,ending_state:shot.action_plan.ending_state}}:{}) };
}
function planConfirmed(state, shot) {
  if(authoringMode(shot)==='shot_description')return true;
  if(authoringMode(shot)!=='action_sequence'||!shot.action_plan)return false;
  return JSON.stringify(shot.action_plan_basis) === JSON.stringify(basis(state, shot));
}

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}
function button(text, action, className = "") {
  const el = element("button", className, text); el.type = "button"; el.onclick = action; return el;
}
function field(parent, label, value, onInput, opts = {}) {
  const wrap = element("label", "sw-field"); wrap.append(element("span", "", label));
  const input = element(opts.area ? "textarea" : "input");
  input.setAttribute("aria-label", label);
  if (!opts.area) input.type = opts.type || "text";
  if (opts.rows) input.rows = opts.rows;
  for (const key of ["min", "max", "step", "placeholder"]) if (opts[key] !== undefined) input[key] = opts[key];
  input.value = value ?? "";
  input.oninput = () => onInput(opts.type === "number" ? Number(input.value) : input.value);
  wrap.append(input); parent.append(wrap); return input;
}
function imageUrl(name) {
  const match = /^(.*?)(?:\s+\[(input|output|temp)\])?$/.exec(name);
  const path = (match?.[1] || name).replaceAll("\\", "/");
  const i = path.lastIndexOf("/");
  return api.apiURL(`/view?${new URLSearchParams({ filename: path.slice(i + 1), subfolder: path.slice(0, Math.max(0, i)), type: match?.[2] || "input" })}`);
}

const STAGES = { analyse: "image_analysis", refine: "action_sequence", write: "prompt_write" };
const STAGE_NAMES = { analyse: "Image analysis", refine: "Description refinement", write: "Prompt writing" };
function latestTiming(current, operation) {
  const stage=operation==='refine'?refinementStage(current):STAGES[operation];
  const attempt=current.last_attempts?.[operation];
  return attempt?.stage===stage?attempt:current.timings?.findLast(t=>t.stage===stage);
}
function timingText(timing) {
  if (!timing) return "Not run yet";
  const ms = timing.total_ms ?? timing.llm_ms;
  if (!Number.isFinite(ms)) return "Timing unavailable";
  return `${timing.status === "failed" ? "Failed after" : "Last run:"} ${(ms / 1000).toFixed(2)} s`;
}

export function mount(node, widget) {
  const root = element("div", "sw-root");
  let state, error = "", importing = false, busy = "", busyStarted = 0, timer = null, analysingAssetId = null;
  let busyOperation = null, busyShotId = null;
  let referenceFeedback = null, pendingReferenceFocus = null;
  let planEdit = null;
  function operationError(parent, current, operation) {
    const attempt = latestTiming(current,operation);
    if (attempt?.status !== 'failed' || !attempt.message || (busyOperation === operation && busyShotId === current.id)) return;
    const message = element('p', 'sw-error sw-operation-error', attempt.message);
    message.setAttribute('role', 'alert');parent.append(message);
  }
  function timingBadge(operation, timing, assetId = null) {
    const running = busyOperation === operation && (assetId ? analysingAssetId === assetId : busyShotId === shot().id);
    const badge = element('span', 'sw-operation-time', running ? `Running · ${((performance.now() - busyStarted) / 1000).toFixed(1)} s` : timingText(timing));
    badge.dataset.state = running ? 'running' : timing?.status === 'failed' ? 'failed' : timing ? 'completed' : 'empty';
    badge.setAttribute('aria-label', `${STAGE_NAMES[operation]} elapsed time`);
    badge.title = running ? 'Elapsed request time' : timing ? `Model operation time, including retries. ${timing.model || timing.calls?.[0]?.model || ''}`.trim() : 'Elapsed time appears here after this operation.';
    return badge;
  }
  function updateProgress() {
    const elapsed = ((performance.now() - busyStarted) / 1000).toFixed(1);
    const label = root.querySelector('.sw-busy');
    if (label) label.textContent = `${busy} · ${elapsed} s`;
    for (const badge of root.querySelectorAll('.sw-operation-time[data-state="running"]')) badge.textContent = `Running · ${elapsed} s`;
  }
  const defaultConfig = {base_url:"http://127.0.0.1:1234/v1",text_model:"",vision_model:"",api_key_env:"",timeout_s:300,unload_url:"",unload_before_generation:false};
  const polling=new Set();
  let connectionTest = null;
  async function post(path, body) {
    const response = await api.fetchApi(path, {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const value = await response.json();
    if (!response.ok) throw Error(value.error || `Request failed (${response.status})`);
    return value;
  }
  function fingerprint(value, id) {
    const index=value.shots.findIndex(s=>s.id===id);
    return JSON.stringify([basis(value,value.shots[index]),value.shots[index].dialogue||"",index>0?value.shots[index-1].brief:""]);
  }
  async function testConnection() {
    if(busy)return;
    const config=clone(state.llm_config||defaultConfig);
    busy='Testing LLM connection';connectionTest={status:'running'};render();
    try{
      const result=await post('/shot-workspace/llm/test',{config});
      if(JSON.stringify(config)!==JSON.stringify(state.llm_config))throw Error('Connection settings changed. Test again.');
      connectionTest={status:'success',result};
    }catch(cause){connectionTest={status:'error',message:cause.message};}
    finally{busy='';render();}
  }
  async function author(operation, asset = null) {
    if(busy) return;
    const captured=clone(state), id=shot().id;
    const actionMode=authoringMode(shot())==='action_sequence';
    const stage=operation==='refine'?refinementStage(shot()):STAGES[operation];
    const original=asset?JSON.stringify([asset.name,asset.image,asset.description]):fingerprint(captured,id);
    busy=operation==="analyse"?"Reading image":operation==="refine"?(actionMode?"Planning action sequence":"Refining description"):"Writing H3 prompt";
    analysingAssetId=asset?.id || null;
    if(asset)delete asset.analysis_error;
    busyOperation=operation;busyShotId=id;busyStarted=performance.now();error="";render();
    timer=setInterval(updateProgress,200);
    try {
      const result=await post(`/shot-workspace/llm/${operation==='refine'?(actionMode?'sequence':'refine'):operation}`,{workspace:captured,asset:asset?clone(asset):undefined,config:state.llm_config||defaultConfig,request:shot().refine_request||""});
      if(!node.graph) return;
      if(asset){
        const current=state.assets.find(a=>a.id===asset.id);
        if(!current) throw Error("Asset removed while analysing. Result was not applied.");
        current.analysis_timing=result.timing;
        current.analysis_attempt={...result.timing,status:'completed'};
        if(JSON.stringify([current.name,current.image,current.description])!==original)throw Error("Asset changed while analysing. Description was kept.");
        current.analysis_suggestion=result.description;current.analysis_content_sha256=result.content_sha256;
        delete current.analysis_error;
      }else{
        const current=state.shots.find(s=>s.id===id);
        if(!current)throw Error("Shot removed while writing. Result was not applied.");
        (current.timings ||= []).push(result.timing);
        (current.last_attempts ||= {})[operation]={...result.timing,status:'completed'};
        if(fingerprint(state,id)!==original)throw Error("Shot or reference context changed while writing. Previous draft/prompt was kept.");
        if(operation==="refine"){
          if(actionMode){
            current.action_plan_required=true;current.action_plan=result.action_plan;planEdit=null;
            delete current.action_plan_basis;
          }else{
            current.before_description=current.brief;current.brief=result.description;
          }
          if(typeof result.dialogue==='string')current.dialogue=result.dialogue;
        }else{
          current.prompt_sections=result.prompt_sections;current.prompt_basis=result.prompt_basis;
          current.prompt_editor_dirty=false;current.prompt_origin="llm";
          current.prompt_draft=JSON.stringify(result.prompt_sections,null,2);
        }
      }
      save();
    }catch(cause){
      error=cause.message;
      const attempt={stage,total_ms:performance.now()-busyStarted,status:'failed',message:error};
      if(asset){const current=state.assets.find(a=>a.id===asset.id);if(current){current.analysis_error=error;current.analysis_attempt=attempt;error='';}}
      else {const current=state.shots.find(s=>s.id===id);if(current){(current.last_attempts ||= {})[operation]=attempt;error='';}}
      save();
    }
    finally{clearInterval(timer);busy="";analysingAssetId=null;busyOperation=null;busyShotId=null;render();}
  }
  async function generate() {
    if(busy)return;
    busy="Submitting shot";error="";render();
    try{
      const captured=clone(state);
      const prompt=await app.graphToPrompt();
      const receipt=await post('/shot-workspace/jobs',{node_id:String(node.id),workspace:captured,prompt:prompt.output});
      const target=state.shots.find(s=>s.id===receipt.shot_id);
      target.job=receipt;save();
      startPoll(receipt.prompt_id,receipt.shot_id);
    }catch(cause){error=cause.message;}
    finally{busy="";render();}
  }
  function startPoll(jobId,shotId){if(polling.has(jobId))return;polling.add(jobId);poll(jobId,shotId);}
  async function poll(jobId,shotId){
    try{
      const response=await api.fetchApi(`/shot-workspace/jobs/${jobId}`);
      if(!response.ok)throw Error('Could not retrieve generation status.');
      const receipt=await response.json();
      if(!node.graph){polling.delete(jobId);return;}
      const target=state.shots.find(s=>s.id===shotId);
      if(!target||target.job?.prompt_id!==jobId){polling.delete(jobId);return;}
      target.job=receipt;save();
      const panel=root.querySelector('.sw-output');
      if(panel)paintOutput(panel,shot());
      if(['queued','running'].includes(receipt.status))setTimeout(()=>poll(jobId,shotId),1500);
      else polling.delete(jobId);
    }catch(cause){error=cause.message;if(node.graph)setTimeout(()=>poll(jobId,shotId),3000);else polling.delete(jobId);}
  }
  function paintOutput(panel,current){
    panel.replaceChildren();
    const job=current.job;
    panel.append(element('h3','sw-panel-title', 'Video output'), element('p','sw-help','Generate with the connected workflow and review this shot’s result.'));
    if(job){
      panel.append(element('p','sw-help',`${job.status} · ${job.generation_ms?`${(job.generation_ms/1000).toFixed(1)}s`:'Timing pending'} · ${job.shot_id}`));
      panel.append(element('p','sw-help',job.continuation||''));
      if(job.error)panel.append(element('p','sw-error',job.error));
      for(const file of job.outputs||[]){
        const video=element('video');video.controls=true;video.preload='metadata';
        const duration=element('p','sw-help sw-delivered-duration','Delivered video duration: reading file…');
        video.onloadedmetadata=()=>{duration.textContent=Number.isFinite(video.duration)&&video.duration>0?`Delivered video duration: ${video.duration.toFixed(2)} s`:'Delivered video duration unavailable.';};
        video.onerror=()=>{duration.textContent='Delivered video duration unavailable — video could not be loaded.';};
        video.src=api.apiURL(`/view?${new URLSearchParams(file)}`);panel.append(duration,video);
      }
    }else panel.append(element('p','sw-help','Output is attached to the queued shot and revision. Continuation depends on the connected workflow.'));
    const active=state.shots.some(s=>['queued','running'].includes(s.job?.status));
    const stale=current.prompt_editor_dirty||!current.prompt_basis||JSON.stringify(current.prompt_basis)!==JSON.stringify(basis(state,current));
    const run=button(active?'Generating…':'Generate this shot',generate,'sw-primary sw-generate');
    const unloadLabel=element('label','sw-unload');
    const unload=element('input');unload.type='checkbox';
    unload.checked=state.llm_config?.unload_before_generation===true;
    unload.disabled=!!busy||active;
    unload.onchange=()=>{state.llm_config ||= clone(defaultConfig);state.llm_config.unload_before_generation=unload.checked;save();};
    unloadLabel.append(unload,document.createTextNode('Unload LLM before generation'));
    panel.append(unloadLabel);
    run.disabled=!!busy||active||!current.prompt_sections||stale;panel.append(run);
  }
  function read() {
    try {
      state = JSON.parse(widget.value);
      if (state.version !== 1 || !Array.isArray(state.shots) || !Array.isArray(state.assets) || !state.shots.length) throw Error("Expected a version 1 workspace with shots and assets.");
    } catch (cause) {
      state = null; root.replaceChildren(element("p", "sw-error", `Workspace could not be loaded: ${cause.message}`));
      const repair = element("textarea"); repair.value = widget.value; repair.rows = 12; repair.setAttribute("aria-label", "Repair workspace JSON");
      root.append(repair, button("Reload repaired JSON", () => { widget.value = repair.value; if (read()) render(); }));
      return false;
    }
    return true;
  }
  function save() {
    widget.value = JSON.stringify(state);
    node.graph?.setDirtyCanvas(true, true);
    node._swRefreshStatus?.();
  }
  function shot() { return state.shots.find((s) => s.id === state.active_shot_id) || state.shots[0]; }
  function mutate(fn, redraw = false) { fn(); save(); if (redraw) render(); }
  function render() {
    if (!state) return;
    const previousScroll = root.querySelector(".sw-editor")?.scrollTop || 0;
    const previousLibraryScroll = root.querySelector(".sw-library-panel")?.scrollTop || 0;
    const promptExpanded = root.querySelector(".sw-prompt-editor")?.open;
    const connectionExpanded = root.querySelector('.sw-connection')?.open;
    const previousSpeech=root.querySelector('.sw-dialogue');
    const speechExpanded=previousSpeech?.dataset.hasDialogue==='true'?previousSpeech.open:undefined;
    const expandedDescriptions = new Set([...root.querySelectorAll('.sw-asset-description[open]')].map(el => el.closest('.sw-asset').dataset.assetId));
    const current = shot(); state.active_shot_id = current.id;
    root.replaceChildren();
    const header = element("header", "sw-header");
    const heading = element("div"); heading.append(element("h2", "", "Shot workspace"), element("p", "", "Author here. Generate in the workflow you already use."));
    header.append(heading, element("span", "sw-badge", "Shot authoring")); root.append(header);
    const toolbar = element("div", "sw-toolbar");
    const selector = element("select"); selector.setAttribute("aria-label", "Active shot");
    state.shots.forEach((s, i) => { const opt = element("option", "", `${i + 1}. ${s.title || "Untitled"}`); opt.value = s.id; opt.selected = s.id === current.id; selector.append(opt); });
    selector.onchange = () => mutate(() => { state.active_shot_id = selector.value; }, true);
    toolbar.append(selector, button("+ Shot", () => mutate(() => {
      const next = fresh(state.shots.length + 1); next.refs = clone(state.shots.at(-1).refs); state.shots.push(next); state.active_shot_id = next.id;
    }, true)), button("Remove shot", () => {
      if (state.shots.length <= 1) return;
      mutate(() => { const i = state.shots.indexOf(current); state.shots.splice(i, 1); state.active_shot_id = state.shots[Math.max(0, i - 1)].id; }, true);
    }), button("Workflow interface ↗", () => {
      const linked = (node.outputs[0].links || []).map(id => node.graph.links[id]).map(link => node.graph.getNodeById(link.target_id));
      let target = linked.find(n => n?.type === "ShotWorkspaceInterface");
      if (!target) {
        target = LiteGraph.createNode("ShotWorkspaceInterface");
        if (!target) { error = "The Workflow Interface node needs the updated backend. Refresh after it is loaded."; render(); return; }
        target.pos = [node.pos[0] + node.size[0] + 240, node.pos[1] + 140];
        node.graph.add(target); node.connect(0, target, 0);
      }
      app.canvas.selectNode(target); app.canvas.centerOnNode(target);
    }, "sw-interface-action")); root.append(toolbar);
    const scroll = element("div", "sw-scroll"); root.append(scroll);
    const editor = element("main", "sw-editor"); scroll.append(editor);
    const sectionNav=element('nav','sw-section-nav');sectionNav.setAttribute('aria-label','Shot authoring sections');
    const sections=[['References','.sw-reference-panel'],['Description','.sw-shot-panel'],['Prompt','.sw-prompt-panel'],['Output','.sw-output']];
    for(const [label,selector] of sections){
      const jump=button(label,()=>{
        const target=editor.querySelector(selector);target?.scrollIntoView({block:'start'});target?.focus({preventScroll:true});
        for(const item of sectionNav.children){if(item.dataset.section===selector)item.setAttribute('aria-current','location');else item.removeAttribute('aria-current');}
      });
      jump.setAttribute('aria-label',`Go to ${label.toLowerCase()}`);jump.dataset.section=selector;sectionNav.append(jump);
    }
    editor.append(sectionNav);
    const connection=element('details','sw-connection');connection.append(element('summary','', 'LLM connection'));
    connection.open=!!connectionExpanded;
    state.llm_config ||= clone(defaultConfig);
    for(const [key,label]of [['base_url','OpenAI-compatible URL'],['text_model','Writing model'],['vision_model','Vision model'],['api_key_env','API key environment variable'],['unload_url','Model unload URL before video (optional)']]){
      field(connection,label,state.llm_config[key],v=>mutate(()=>{state.llm_config[key]=v;connectionTest=null;root.querySelector('.sw-connection-status')?.remove();}));
    }
    connection.append(button(connectionTest?.status==='running'?'Testing…':'Test connection',testConnection));
    if(connectionTest){
      const text=connectionTest.status==='running'?'Checking text and vision requests…':connectionTest.status==='error'?connectionTest.message:
        `Connected · Text: ${connectionTest.result.text.model} · Vision: ${connectionTest.result.vision.model} · Both requests passed.`;
      const status=element('p',`sw-connection-status ${connectionTest.status==='error'?'sw-error':'sw-help'}`,text);
      status.setAttribute('role',connectionTest.status==='error'?'alert':'status');connection.append(status);
    }
    const extraMedia = button('Advanced media ports',()=>{
      const target=LiteGraph.createNode('ShotWorkspaceMedia');
      if(!target){error='Reload ComfyUI after enabling the updated node package.';render();return;}
      target.pos=[node.pos[0]+node.size[0]+80,node.pos[1]];node.graph.add(target);node.connect(0,target,0);
    });scroll.append(connection);
    const references=element('section','sw-panel sw-reference-panel');editor.append(references);
    const referenceHeader=element('div','sw-section-header');referenceHeader.append(element('h3','sw-panel-title','Shot references'),element('span','sw-reference-count',`${current.refs.length} / 9 pictures`));
    references.append(referenceHeader,element('p','sw-help','These pictures are sent in this order. The assistant determines how to use each picture from its description and your brief.'));
    const feedback=element('p','sw-reference-feedback',referenceFeedback?.shotId===current.id?referenceFeedback.text:'');
    feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');references.append(feedback);
    const referenceList=element('ol','sw-references');referenceList.setAttribute('aria-label','Pictures for this shot');referenceList.tabIndex=0;references.append(referenceList);
    if(!current.refs.length)references.append(element('p','sw-reference-empty','No pictures selected. Choose “Use in this shot” in the asset library.'));
    current.refs.forEach((ref,index)=>{
      const asset=state.assets.find(a=>a.id===ref.asset_id);if(!asset)return;
      const row=element('li','sw-reference');row.dataset.assetId=asset.id;row.tabIndex=-1;
      const picture=element('img');picture.src=imageUrl(asset.image);picture.alt=asset.name;picture.loading='lazy';
      const content=element('div','sw-reference-content');
      const title=element('div','sw-reference-title');const name=element('span','sw-reference-name',asset.name);name.title=asset.name;title.append(element('strong','sw-picture-number',`Picture ${index+1}`),name);content.append(title);
      const controls=element('div','sw-reference-actions');
      for(const [delta,label,symbol] of [[-1,'earlier','←'],[1,'later','→']]){
        const move=button(symbol,()=>mutate(()=>{
          const target=index+delta;[current.refs[index],current.refs[target]]=[current.refs[target],current.refs[index]];
          referenceFeedback={shotId:current.id,text:`${asset.name} is now Picture ${target+1}.`};pendingReferenceFocus={assetId:asset.id,direction:label};
        },true));
        move.dataset.direction=label;
        move.setAttribute('aria-label',`Move Picture ${index+1} ${label}`);move.title=`Move Picture ${index+1} ${label}`;move.disabled=index+delta<0||index+delta>=current.refs.length;controls.append(move);
      }
      const remove=button('Remove',()=>mutate(()=>{
        current.refs.splice(index,1);referenceFeedback={shotId:current.id,text:`${asset.name} removed from this shot. It stays in the asset library.`};
        pendingReferenceFocus={assetId:(current.refs[index]||current.refs[index-1])?.asset_id};
      },true));remove.setAttribute('aria-label',`Remove Picture ${index+1}`);controls.append(remove);
      row.append(picture,content,controls);referenceList.append(row);
    });
    const referenceWarning=element('p','sw-reference-warning');referenceWarning.hidden=true;references.append(referenceWarning);
    const shotPanel=element('section','sw-panel sw-shot-panel');
    const descriptionMode=authoringMode(current),actionMode=descriptionMode==='action_sequence';
    shotPanel.append(element('h3','sw-panel-title',actionMode?'Action planning':'Shot description'));
    const modeField=element('label','sw-field'),descriptionSelect=element('select');modeField.append(element('span','','Description mode'));
    descriptionSelect.setAttribute('aria-label','Description mode');
    for(const [value,label]of [['shot_description','Shot description'],['action_sequence','Action sequence']]){const opt=element('option','',label);opt.value=value;descriptionSelect.append(opt);}
    descriptionSelect.value=descriptionMode;descriptionSelect.disabled=!!busy;
    descriptionSelect.onchange=()=>mutate(()=>{
      const drafts=current.description_drafts||={};
      drafts[descriptionMode]={brief:current.brief,refine_request:current.refine_request||'',...(current.before_description!==undefined?{before_description:current.before_description}:{})};
      const target=drafts[descriptionSelect.value]||{brief:current.brief,refine_request:''};
      current.authoring_mode=descriptionSelect.value;current.action_plan_required=current.authoring_mode==='action_sequence';
      current.brief=target.brief;current.refine_request=target.refine_request;
      delete current.before_description;if(target.before_description!==undefined)current.before_description=target.before_description;
      delete current.prompt_basis;delete current.action_plan_basis;
      if(current.last_attempts)delete current.last_attempts.write;
      planEdit=null;error='';
    },true);
    modeField.append(descriptionSelect);shotPanel.append(modeField,element('p','sw-help',actionMode?'Give a rough idea. Refine proposes an action sequence to review and confirm before writing the prompt.':'Describe the shot. Refine improves the description; you can generate the prompt without an action sequence.'));
    if(busy)shotPanel.append(element('p','sw-busy',busy));
    editor.append(shotPanel);
    const summary = element("div", "sw-summary");
    field(summary, "Title", current.title, (v) => mutate(() => { current.title = v; selector.selectedOptions[0].textContent = `${state.shots.indexOf(current) + 1}. ${v}`; }));
    const numbers = element("div", "sw-numbers");
    field(numbers, "Sampling duration (s)", current.duration_s, (v) => mutate(() => current.duration_s = v), { type: "number", min: 0.1, max: 120, step: 0.1 });
    field(numbers, "Width", current.width, (v) => mutate(() => current.width = v), { type: "number", min: 32, max: 16384, step: 32 });
    field(numbers, "Height", current.height, (v) => mutate(() => current.height = v), { type: "number", min: 32, max: 16384, step: 32 });
    summary.append(numbers); shotPanel.append(summary);
    shotPanel.append(element('p','sw-help sw-duration-help','Model input before workflow trimming. Motion Context removes overlap; the delivered video’s measured duration appears with its result.'));
    field(shotPanel, actionMode?"Rough shot description":"Shot description", current.brief, (v) => mutate(() => current.brief = v), { area: true, rows: 5, placeholder: actionMode?"For example: two people get into a fight.":"Describe the scene, action and camera intent." });
    const assist=element('div','sw-actions');
    const refine=button('Refine',()=>author('refine'));refine.disabled=!!busy||!['shot_description','action_sequence'].includes(descriptionMode);
    assist.append(refine,timingBadge('refine',latestTiming(current,'refine')));
    if(!actionMode&&current.before_description!==undefined)assist.append(button('Undo description',()=>mutate(()=>{[current.brief,current.before_description]=[current.before_description,current.brief];},true)));
    shotPanel.append(assist);
    operationError(shotPanel,current,'refine');
    field(shotPanel,'Refinement request (optional)',current.refine_request||'',v=>mutate(()=>current.refine_request=v),{placeholder:'For example: keep the camera locked and make the action slower.'});
    const continuity=element('section','sw-continuation');
    continuity.append(element('h4','','Video continuation · H3 only'));
    const mode=element('select');mode.setAttribute('aria-label','Video continuation');
    for(const [value,label] of [['off','New clip'],['external_workflow','Continue from workflow video']]){const opt=element('option','',label);opt.value=value;mode.append(opt);}
    mode.value=current.continuity?.mode||'off';mode.onchange=()=>mutate(()=>{current.continuity=mode.value==='external_workflow'?{mode:mode.value,source_node_id:'',starting_state:''}:{mode:'off'};},true);continuity.append(mode);
    if(mode.value==='external_workflow'){
      const loaders=(node.graph?._nodes||[]).filter(n=>/LoadVideo|VideoLoader/i.test(n.type||''));
      const select=element('select');select.setAttribute('aria-label','Workflow video source');
      const none=element('option','','Choose a connected video loader');none.value='';select.append(none);
      for(const n of loaders){const file=n.widgets?.find(w=>['file','video','filename'].includes(w.name));const opt=element('option','',`${n.title||n.type} #${n.id}${file?.value?' · '+file.value:''}`);opt.value=String(n.id);select.append(opt);}
      select.value=current.continuity?.source_node_id||'';
      select.onchange=()=>mutate(()=>{current.continuity.source_node_id=select.value;},true);continuity.append(select);
      field(continuity,'接续起点 / Starting state',current.continuity?.starting_state||'',v=>mutate(()=>current.continuity.starting_state=v),{area:true,rows:2,placeholder:'Blue on the left advances; red on the right receives. Verify against the actual ending.'});
      continuity.append(element('p','sw-help','Video stays in the existing Motion Context / AddGuide graph. The LLM receives only this starting-state text, never video or tail frames. Select the file in its video loader; a connection is checked on Generate.'));
    }
    shotPanel.append(continuity);
    if(actionMode&&current.action_plan){
      const plan=element('section','sw-action-plan');plan.append(element('h3','','Action sequence'));
      if(planEdit?.shotId===current.id){
        field(plan,'Starting state',planEdit.starting_state,v=>planEdit.starting_state=v);
        field(plan,'Action beats',planEdit.beats,v=>planEdit.beats=v,{area:true,rows:4,placeholder:'One action beat per line.'});
        field(plan,'Ending state',planEdit.ending_state,v=>planEdit.ending_state=v);
        const editActions=element('div','sw-actions');
        editActions.append(button('Save action sequence',()=>{
          const beats=planEdit.beats.split('\n').map(b=>b.trim()).filter(Boolean);
          if(!planEdit.starting_state.trim()||!planEdit.ending_state.trim()||!beats.length||beats.length>12){error='Fill starting/ending state and 1–12 action beats.';render();return;}
          if(beats.some(b=>!/^([^:：\n]{1,60})[:：]\s*\S/u.test(b))){error='Start each line with a character name: Character: action.';render();return;}
          mutate(()=>{current.action_plan={starting_state:planEdit.starting_state.trim(),beats,ending_state:planEdit.ending_state.trim()};planEdit=null;error='';},true);
        },'sw-primary'),button('Cancel edit',()=>{planEdit=null;error='';render();}));plan.append(editActions);
      }else{
        const summary=element('div','sw-plan-summary');
        summary.append(element('p','sw-plan-context',`Start · ${current.action_plan.starting_state}`));
        for(const beat of current.action_plan.beats){
          const match=/^([^:：\n]{1,60})[:：]\s*([\s\S]+)$/u.exec(beat);
          const row=element('div','sw-plan-row');
          row.append(element('strong','sw-plan-actor',match?match[1].trim()+':':'Action:'),element('span','sw-plan-action',match?match[2]:beat));summary.append(row);
        }
        summary.append(element('p','sw-plan-context',`End · ${current.action_plan.ending_state}`));plan.append(summary);
        plan.append(button('Edit action sequence',()=>{planEdit={shotId:current.id,starting_state:current.action_plan.starting_state,beats:current.action_plan.beats.join('\n'),ending_state:current.action_plan.ending_state};render();}));
      }
      plan.append(element('p','sw-plan-status',planConfirmed(state,current)?'Confirmed':'Review and confirm this sequence'));
      plan.append(button('Confirm action sequence',()=>{
        if(!current.action_plan.starting_state.trim()||!current.action_plan.ending_state.trim()||!current.action_plan.beats.length||current.action_plan.beats.length>12||current.action_plan.beats.some(b=>!b.trim())){error='Fill starting/ending state and 1–12 action beats.';render();return;}
        mutate(()=>{current.action_plan_basis=clone(basis(state,current));},true);
      },'sw-confirm-plan sw-primary'));shotPanel.append(plan);
    }
    const speech=element('details','sw-dialogue');speech.dataset.hasDialogue=String(!!current.dialogue);speech.open=speechExpanded??!!current.dialogue;speech.append(element('summary','','Dialogue (optional)'));
    field(speech,'Exact dialogue cues',current.dialogue||'',v=>mutate(()=>current.dialogue=v),{area:true,rows:2,placeholder:'Speaker [Language]: exact words'});shotPanel.append(speech);
    const libraryPanel=element('section','sw-panel sw-library-panel');scroll.append(libraryPanel);
    const assetsHeader = element("div", "sw-section-header"); assetsHeader.append(element("h3", "", `Asset library (${state.assets.length})`));
    const picker = element("input"); picker.type = "file"; picker.accept = "image/png,image/jpeg,image/webp"; picker.multiple = true; picker.hidden = true;
    const upload = button(importing ? "Uploading…" : "+ Images", () => picker.click()); upload.disabled = importing;
    picker.onchange = async () => {
      importing = true; error = ""; render();
      try {
        for (const file of picker.files) {
          const form = new FormData(); form.append("image", file); form.append("type", "input"); form.append("subfolder", "shot_workspace");
          const response = await api.fetchApi("/upload/image", { method: "POST", body: form });
          if (!response.ok) throw Error(`Image upload failed (${response.status}).`);
          const result = await response.json();
          state.assets.push({ id: uid(), name: file.name.replace(/\.[^.]+$/, ""), image: [result.subfolder, result.name].filter(Boolean).join("/"), description: "" }); save();
        }
      } catch (cause) { error = cause.message; }
      finally { importing = false; render(); }
    };
    assetsHeader.append(upload, picker); libraryPanel.append(assetsHeader);
    libraryPanel.append(element("p", "sw-help", "Read each image once and save its description. Refine and prompt writing reuse that text. H3 still receives the original pictures."));
    const library = element("div", "sw-library");
    if (!state.assets.length) library.append(element("p", "sw-empty", "Add images to start your reference library."));
    for (const asset of state.assets) {
      const refIndex = current.refs.findIndex((r) => r.asset_id === asset.id), selected = refIndex >= 0;
      const card = element("article", `sw-asset${selected ? " selected" : ""}`);
      card.dataset.assetId = asset.id;
      const top = element("div", "sw-asset-top"), image = element("img"); image.src = imageUrl(asset.image); image.alt = asset.name; image.loading = "lazy";
      top.append(image);
      const fields = element("div", "sw-asset-fields");
      field(fields, "Asset name", asset.name, (v) => {
        mutate(() => asset.name = v);image.alt=v;
        const reference=[...root.querySelectorAll('.sw-reference')].find(el=>el.dataset.assetId===asset.id);
        if(reference){reference.querySelector('.sw-reference-name').textContent=v;reference.querySelector('.sw-reference-name').title=v;reference.querySelector('img').alt=v;}
      });
      fields.append(button(selected ? `✓ Picture ${refIndex + 1}` : "Use in this shot", () => mutate(() => {
        if (current.refs.length >= 9) { error = "H3 accepts at most 9 image references."; return; } current.refs.push({ asset_id: asset.id, role: "reference", notes: "" });
        referenceFeedback={shotId:current.id,text:`${asset.name} added as Picture ${current.refs.length}.`};
      }, true), selected ? "sw-selected" : ""));
      if(selected)fields.lastElementChild.onclick=()=>{const target=[...root.querySelectorAll('.sw-reference')].find(el=>el.dataset.assetId===asset.id);target?.scrollIntoView({block:'nearest'});target?.focus({preventScroll:true});};
      top.append(fields); card.append(top);
      const description = element("details", "sw-asset-description");
      description.open = expandedDescriptions.has(asset.id);
      description.append(element("summary", "", asset.description?.trim() ? "Saved description · ready" : "Saved description · required"));
      field(description, "Saved description", asset.description, (v) => mutate(() => asset.description = v), { area: true, rows: 4 });
      card.append(description);
      const analysis=element('div','sw-actions');analysis.append(button('Analyse image',()=>author('analyse',asset)),timingBadge('analyse',asset.analysis_attempt||asset.analysis_timing,asset.id));card.append(analysis);
      if(analysingAssetId===asset.id){
        const status=element('p','sw-help sw-analysis-status','Analysing image — waiting for the vision model…');status.setAttribute('role','status');card.append(status);
      }
      if(asset.analysis_error){
        const failure=element('p','sw-error',asset.analysis_error);failure.setAttribute('role','alert');card.append(failure);
        card.append(button('LLM connection',()=>{connection.open=true;connection.scrollIntoView({block:'nearest'});}));
      }
      if(asset.analysis_suggestion){
        const status=element('p','sw-help sw-analysis-status','Analysis ready — review below, then choose Use description.');status.setAttribute('role','status');card.append(status);
        field(card,'Analysis suggestion',asset.analysis_suggestion,v=>mutate(()=>asset.analysis_suggestion=v),{area:true,rows:3});
        card.append(button('Use description',()=>{description.open=true;mutate(()=>{asset.description=asset.analysis_suggestion;delete asset.analysis_suggestion;},true);}));
      }
      library.append(card);
    }
    libraryPanel.append(library);
    const promptPanel=element('section','sw-panel sw-prompt-panel');editor.append(promptPanel);
    const promptHeader = element("div", "sw-section-header"); promptHeader.append(element("h3", "", "H3 prompt"), button('Generate prompt',()=>author('write'),'sw-write-prompt sw-primary')); promptPanel.append(promptHeader);
    promptPanel.append(element('p','sw-help',actionMode?'Confirm the action sequence, then generate the six-field H3 prompt. Editing the sequence or references requires a new confirmation and prompt.':'Generate the six-field H3 prompt from the current shot description and selected references.'),timingBadge('write',latestTiming(current,'write')));
    operationError(promptPanel,current,'write');
    const status = element("p", "sw-status"); promptPanel.append(status);
    node._swRefreshStatus = () => {
      const count = Math.max(5, Math.ceil(Number(current.duration_s) * 24)); const frames = count + ((5 - count) % 17 + 17) % 17;
      const stale = current.prompt_editor_dirty || (current.prompt_sections && !current.prompt_basis) || (current.prompt_basis && JSON.stringify(current.prompt_basis) !== JSON.stringify(basis(state, current)));
      const trimNote = current.continuity?.mode === "external_workflow" ? ", before external trim" : "";
      status.textContent = `${current.refs.length} references · ${frames} H3 input frames at 24 fps (${(frames / 24).toFixed(2)}s${trimNote}) · ${!current.prompt_sections ? "No prompt accepted" : stale ? "Prompt out of date — rewrite before generating" : current.prompt_origin==='llm'?'LLM prompt saved':'Manual prompt accepted'}`;
      referenceWarning.hidden=!current.prompt_sections||!stale;
      referenceWarning.textContent='Prompt out of date. Check the Picture numbers and rewrite or review the prompt before generating.';
      const editing=planEdit?.shotId===current.id;
      const confirmed=planConfirmed(state,current)&&!editing;
      const confirm=root.querySelector('.sw-confirm-plan');if(confirm)confirm.disabled=!!busy||editing;
      const write=root.querySelector('.sw-write-prompt');if(write)write.disabled=!!busy||!confirmed;
      const planStatus=root.querySelector('.sw-plan-status');if(planStatus)planStatus.textContent=confirmed?'Confirmed':editing?'Editing draft — save or cancel':'Sequence changed — review and confirm';
      const run=root.querySelector('.sw-generate');if(run)run.disabled=!!busy||state.shots.some(s=>['queued','running'].includes(s.job?.status))||!current.prompt_sections||!!stale||!confirmed;
      const preview=root.querySelector('.sw-prompt-preview');
      if(preview){preview.dataset.stale=String(!!stale);preview.querySelector('.sw-prompt-preview-label').textContent=stale?'Saved prompt · Needs review':'Saved prompt';}
    };
    if(current.prompt_sections){
      const preview=element('div','sw-prompt-preview');preview.append(element('p','sw-prompt-preview-label','Saved prompt'));
      KEYS.forEach((key,index)=>{
        const section=element('section');section.append(element('h4','',SECTION_NAMES[index]));
        const text=element('p');
        for(const part of String(current.prompt_sections[key]||'').split(/(<Picture\s+\d+>)/g)){
          text.append(/^<Picture\s+\d+>$/.test(part)?element('mark','sw-picture-tag',part):document.createTextNode(part));
        }
        section.append(text);preview.append(section);
      });
      promptPanel.append(preview);
    }
    const details = element("details", "sw-prompt-editor"); details.open = promptExpanded ?? !!current.prompt_editor_dirty;
    details.append(element("summary", "", "Review / edit six-section prompt"));
    const defaultSections = Object.fromEntries(KEYS.map((key) => [key, ""]));
    field(details, "Prompt sections JSON", current.prompt_draft ?? JSON.stringify(current.prompt_sections || defaultSections, null, 2), (v) => mutate(() => { current.prompt_draft = v; current.prompt_editor_dirty = true; }), { area: true, rows: 8 });
    details.append(button("Accept manual prompt for this shot", () => {
      try {
        const sections = JSON.parse(current.prompt_draft ?? JSON.stringify(current.prompt_sections || defaultSections));
        if (Object.keys(sections).length !== 6 || KEYS.some((k) => typeof sections[k] !== "string" || !sections[k].trim())) throw Error("Fill all six sections with nonempty text. Use None for no music.");
        const text = KEYS.map((k) => sections[k]).join("\n");
        const indices = [...text.matchAll(/<Picture\s+(\d+)>/g)].map((m) => Number(m[1]));
        if (current.refs.some((r, i) => !indices.includes(i + 1)) || indices.some((i) => i < 1 || i > current.refs.length)) throw Error("Mention every selected <Picture N> and no unselected Picture tags.");
        if (/<(?:Audio|Video)\s+\d+>/.test(text)) throw Error("This prototype binds image references only.");
        current.prompt_sections = sections; current.prompt_basis = basis(state, current); current.prompt_editor_dirty = false;current.prompt_origin='manual'; error = ""; save(); render();
      } catch (cause) { error = cause.message; render(); }
    }, "sw-primary")); promptPanel.append(details);
    if(current.timings?.length){
      const table=element('table','sw-timings');const head=element('tr');
      for(const label of ['LLM stage','Model','Seconds','Calls'])head.append(element('th','',label));table.append(head);
      for(const timing of current.timings){const row=element('tr');for(const text of [timing.stage,timing.model||timing.calls?.[0]?.model||'—',Number.isFinite(timing.llm_ms)?(timing.llm_ms/1000).toFixed(2):'—',String(timing.calls?.length||0)])row.append(element('td','',text));table.append(row);}const history=element('details','sw-diagnostics');history.append(element('summary','','Call history'),table);promptPanel.append(history);
    }
    const output=element('section','sw-output');paintOutput(output,current);editor.append(output);
    if (error) editor.append(element("p", "sw-error", error));
    const connectionNotes=button('Connection notes ↗',()=>{
      let note=node.graph._nodes.find(n=>n.properties?.shot_workspace_connection_notes);
      if(!note){
        note=LiteGraph.createNode('MarkdownNote')||LiteGraph.createNode('Note');
        if(!note?.widgets?.length){error='The built-in Note node is unavailable. Refresh ComfyUI and try again.';render();return;}
        const text=`## Connect your workflow

Start with the receiving workflow: find its prompt, reference images and continuation inputs. Keep its model, sampler and decoding chain in place.

**Prompt:** Workflow Interface · prompt → the workflow's text encoder.

**Reference images:** Workflow Interface · image_1 … image_9 → reference image inputs. Picture order matches Shot references.

**Video continuation:** Choose the previous decoded clip in native Load Video. Standard Media Outputs · video → Get Video Components → native Motion Context frames and audio.

**Latent continuation:** Choose the previous native cache in Motion Context Load Latent. Standard Media Outputs · context_latent → compatible native Motion Context input. LATENT types are not interchangeable across models.

For an independent shot, leave continuation disconnected. Advanced media ports creates the media passthrough node; Workflow interface creates or locates the authoring outputs. Connect only the inputs your workflow needs.`;
        note.title='Connect your workflow';note.properties.shot_workspace_connection_notes=true;
        note.widgets[0].value=text;note.widgets[0].callback?.(text);
        const anchor=node.graph._nodes.find(n=>n.type==='ShotWorkspaceInterface');
        note.pos=anchor?[anchor.pos[0]+anchor.size[0]+80,anchor.pos[1]]:[node.pos[0]+node.size[0]+720,node.pos[1]+140];
        note.setSize([480,320]);node.graph.add(note);
      }
      app.canvas.selectNode(note);app.canvas.centerOnNode(note);app.canvas.setDirty(true,true);
    });
    const footer = element("footer", "sw-footer"); footer.append(connectionNotes, extraMedia); root.append(footer);
    for(const section of editor.querySelectorAll('section'))section.tabIndex=-1;
    editor.scrollTop = previousScroll;
    libraryPanel.scrollTop = previousLibraryScroll;
    const updateNavigation=()=>{
      const threshold=sectionNav.getBoundingClientRect().bottom+32;
      let active=sections[0][1];
      for(const [,selector] of sections)if(editor.querySelector(selector).getBoundingClientRect().top<=threshold)active=selector;
      for(const item of sectionNav.children){if(item.dataset.section===active)item.setAttribute('aria-current','location');else item.removeAttribute('aria-current');}
    };
    editor.addEventListener('scroll',updateNavigation,{passive:true});scroll.addEventListener('scroll',updateNavigation,{passive:true});updateNavigation();
    if(pendingReferenceFocus){
      const target=[...root.querySelectorAll('.sw-reference')].find(row=>row.dataset.assetId===pendingReferenceFocus.assetId);
      const move=target?.querySelector(`[data-direction="${pendingReferenceFocus.direction}"]`);
      const focus=move&&!move.disabled?move:target||references;
      focus.focus({preventScroll:true});focus.scrollIntoView({block:'nearest'});pendingReferenceFocus=null;
    }
    node._swRefreshStatus();
    if(busy)root.querySelectorAll('input,textarea,select,button').forEach(el=>el.disabled=true);
  }
  for (const type of ["pointerdown", "mousedown", "dblclick", "keydown"]) root.addEventListener(type, (e) => e.stopPropagation());
  root.addEventListener("wheel", (e) => e.stopPropagation());
  const dom = node.addDOMWidget("shot_workspace_editor", "SHOT_WORKSPACE_EDITOR", root, { serialize: false });
  dom.computeSize = (width) => [width, Math.max(580, node.size[1] - 210)];
  node._swReload = () => { if (read()) {render();for(const s of state.shots)if(['queued','running'].includes(s.job?.status))startPoll(s.job.prompt_id,s.id);} };
  node._swReload();
  return dom;
}

app.registerExtension({
  name: "ShotWorkspace.InterfacePrototype",
  async setup() {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = new URL("./workspace.css", import.meta.url).href; document.head.append(css);
  },
  async beforeRegisterNodeDef(nodeType, nodeData) {
    if (nodeData.name === "ShotWorkspaceInterface") {
      const created = nodeType.prototype.onNodeCreated;
      nodeType.prototype.onNodeCreated = function () { created?.apply(this, arguments); this.setSize([300, 380]); };
    }
    if (nodeData.name === "ShotWorkspaceLLMRequest") {
      const executed = nodeType.prototype.onExecuted;
      nodeType.prototype.onExecuted = function (message) {
        executed?.apply(this, arguments);
        let view = this.widgets?.find((w) => w.name === "request_preview");
        if (!view) view = this.addWidget("text", "request_preview", "", () => {}, { multiline: true });
        view.value = message.text?.join("\n") || "";
      };
    }
    if (nodeData.name !== "ShotWorkspace") return;
    const created = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function () {
      created?.apply(this, arguments);
      const widget = this.widgets.find((w) => w.name === "workspace_json");
      // Keep the actual backend widget serialized, with the editor as its view.
      widget.computeSize = () => [0, -4];
      if (widget.element) widget.element.style.display = "none";
      mount(this, widget); this.setSize([800, 940]);
    };
    const configured = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function () { configured?.apply(this, arguments); this._swReload?.(); };
  },
});
