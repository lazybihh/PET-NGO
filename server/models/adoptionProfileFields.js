// Templates and animal snapshots share the same shape. A dropdown value is an
// option ID, never a label. The value on a template is its default selection.
const idPattern = /^[a-z0-9-]{1,64}$/;
const fail = message => { throw Object.assign(new Error(message), { status: 400 }); };
const plain = value => value && typeof value === 'object' && !Array.isArray(value);
const validKeys = (value, keys) => plain(value) && Object.keys(value).every(key => keys.includes(key));
const labelKey = label => label.toLocaleLowerCase('en-IN');
export const maxProfileFields = 50;
export function validateProfileFields(input) {
  if (!Array.isArray(input) || input.length > maxProfileFields) fail('Use up to 50 profile fields.');
  const ids = new Set(), labels = new Set();
  return input.map(field => {
    if (!validKeys(field, ['id','group','label','type','options','value'])
      || typeof field.id !== 'string' || !idPattern.test(field.id) || ids.has(field.id)
      || !['health','compatibility'].includes(field.group)
      || !['shortText','longText','dropdown'].includes(field.type)) fail('Invalid or duplicate profile field.');
    ids.add(field.id);
    const label = typeof field.label === 'string' ? field.label.trim() : '';
    const labelId = field.group + ':' + labelKey(label);
    if (!label || label.length > 100 || labels.has(labelId)) fail('Field labels must be unique within a section and contain 1–100 characters.');
    labels.add(labelId);
    if (!Array.isArray(field.options) || field.options.length > 30 || (field.type !== 'dropdown' && field.options.length)) fail('Invalid field options.');
    const optionIds = new Set(), optionLabels = new Set();
    const options = field.options.map(option => {
      if (!validKeys(option,['id','label']) || typeof option.id !== 'string' || !idPattern.test(option.id) || optionIds.has(option.id)) fail('Options need unique stable IDs.');
      const label = typeof option.label === 'string' ? option.label.trim() : '';
      if (!label || label.length > 100 || optionLabels.has(labelKey(label))) fail('Option labels must be unique and contain 1–100 characters.');
      optionIds.add(option.id); optionLabels.add(labelKey(label));
      return {id:option.id,label};
    });
    if (typeof field.value !== 'string') fail('Invalid field value.');
    const value = field.value.trim();
    if (field.type === 'dropdown') {
      if (!options.length || (value && !optionIds.has(value))) fail('Each dropdown needs at least one option and a valid selection (or no selection).');
    } else if (value.length > (field.type === 'shortText' ? 250 : 3000)) fail('Field value is too long.');
    return {id:field.id,group:field.group,label,type:field.type,options,value};
  });
}
const health = [
  ['vaccination','Vaccination','shortText'], ['sterilisation','Sterilisation','shortText'],
  ['deworming','Deworming','shortText'], ['medicalNeeds','Medical needs','longText'],
];
const compatibility = [['dogs','Compatible with dogs'],['cats','Compatible with cats'],['children','Compatible with children'],['specialCare','Special care']];
const standardOptions = [{id:'not-assessed',label:'Not assessed',active:true,meaning:'unknown'},{id:'yes',label:'Yes',active:true,meaning:'yes'},{id:'no',label:'No',active:true,meaning:'no'}];
const stable = id => id.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
const field = (id,group,label,type,value='',options=[]) => ({id,group,label,type,value,options});
const simpleOptions = options => options.map(({id,label})=>({id,label}));
function selectedLegacy(items, raw) {
  if (typeof raw === 'boolean') raw = raw ? 'yes' : 'no';
  if (raw == null || raw === '') raw = 'not-assessed';
  const exact = items.find(o=>o.id===raw);
  if (exact) return exact;
  const meanings = {yes:'yes',no:'no','not assessed':'unknown','not-assessed':'unknown'};
  const key = String(raw).toLowerCase();
  const meaning = Object.hasOwn(meanings,key) ? meanings[key] : undefined;
  return items.find(o=>o.standard && o.meaning===meaning) || items.find(o=>o.meaning===meaning);
}
// Legacy definitions are never rewritten by the new template editor. Old
// records retain their own legacy values and the old labels/options until saved.
export function legacyProfileFields(doc, optionSets = {}, definitions = [], template = false) {
  const result = health.map(([id,label,type])=>field(stable(id),'health',label,type,template?'':String(doc?.health?.[id]||'')));
  for (const [key,label] of compatibility) {
    const items = optionSets[key] || standardOptions;
    const raw = template ? null : key==='specialCare'?doc?.specialCare:doc?.compatibility?.[key];
    const selected = selectedLegacy(items,raw);
    const options = simpleOptions(items.filter(o=>o.active || (!template && o.id===selected?.id)));
    // Preserve even an orphaned legacy selection as a displayable local option.
    let value = selected && options.some(o=>o.id===selected.id) ? selected.id : '';
    if (!template && !selected && raw != null && raw !== '') {
      const label=String(raw).slice(0,100);
      const same=options.find(o=>labelKey(o.label)===labelKey(label));
      if(same) value=same.id;
      else { let id='retained-legacy'; for(let i=1;options.some(o=>o.id===id);i++) id='retained-legacy-'+i; options.push({id,label});value=id; }
    }
    result.push(field(stable(key),'compatibility',label,'dropdown',value,options.length?options:simpleOptions(standardOptions)));
  }
  result.push(field('care-requirements','compatibility','Care requirements','longText',template?'':String(doc?.careRequirements||'')));
  for (const definition of definitions) {
    const raw = template?'':doc?.customFields?.[definition.id];
    if (!definition.active && !raw) continue;
    let options = [], value = typeof raw==='string'?raw:'';
    if (definition.type==='dropdown') {
      options = simpleOptions((definition.options||[]).filter(o=>o.active || (!template && o.id===value)));
      if (value && !options.some(o=>o.id===value)) {
        const label=value.slice(0,100),same=options.find(o=>labelKey(o.label)===labelKey(label));
        if(same) value=same.id;
        else { let id='retained-legacy';for(let i=1;options.some(o=>o.id===id);i++) id='retained-legacy-'+i;options.push({id,label});value=id; }
      }
      if (!options.length) continue;
    }
    let id = definition.id;
    for(let i=1;result.some(f=>f.id===id);i++) id = definition.id.slice(0,55) + '-old-' + i;
    result.push(field(id,'health',definition.label,definition.type,value,options));
  }
  return result;
}
function copyFields(fields) {
  return fields.map(f=>({
    id:f.id,group:f.group,label:f.label,type:f.type,value:f.value,options:simpleOptions(f.options||[])
  }));
}
export function profileTemplates(catalog) {
  return Array.isArray(catalog?.profileTemplates) ? copyFields(catalog.profileTemplates) : legacyProfileFields(null,catalog?.optionSets,catalog?.fieldDefinitions,true);
}
export function animalProfileFields(doc, optionSets, definitions) {
  return Array.isArray(doc.profileFields) ? copyFields(doc.profileFields) : legacyProfileFields(doc,optionSets,definitions);
}
export function publicProfileFields(fields) {
  return fields.map(({id,group,label,type,value,options})=>({id,group,label,value:type==='dropdown' ? options.find(o=>o.id===value)?.label || '' : value}));
}
