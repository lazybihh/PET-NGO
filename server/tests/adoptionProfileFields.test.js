import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import mongoose from 'mongoose';
import Admin from '../models/Admin.js';
import { Adoption, Animal, animalContent, animalOptionDefaults, defaults } from '../models/Adoption.js';
import { profileTemplates, validateProfileFields, animalProfileFields, publicProfileFields } from '../models/adoptionProfileFields.js';
import routes from '../routes/adoptionRoutes.js';
import { requireTrustedOrigin } from '../middleware/auth.js';

const clone = structuredClone;
const health = {id:'deworming',group:'health',label:'Deworming',type:'shortText',options:[],value:''};
const dogs = {id:'dogs',group:'compatibility',label:'Compatible with dogs',type:'dropdown',options:[{id:'yes',label:'Yes'},{id:'supervised',label:'With supervision'}],value:'supervised'};
const legacy = { _id:'507f1f77bcf86cd799439011', slug:'old-pet', name:'Old pet', species:'Dog', age:'Adult', gender:'Male', images:[], published:true, featured:false, archived:false,status:'available',revision:0, health:{deworming:'Complete'},compatibility:{dogs:'gentle'},specialCare:true,careRequirements:'Quiet home',customFields:{'extra-field':'custom-val'} };
const optionSets = clone(animalOptionDefaults);
optionSets.dogs.push({id:'gentle',label:'Gentle dogs only',meaning:'yes',active:false,standard:false});
const definitions=[{id:'extra-field',label:'Extra field',type:'dropdown',active:false,options:[{id:'custom-val',label:'Custom legacy choice',active:false}]}];

test('Legacy profiles retain fixed data, inactive selected options and custom fields',()=>{
  const rows=animalProfileFields(legacy,optionSets,definitions);
  assert.equal(rows.find(f=>f.id==='deworming').value,'Complete');
  const oldDogs=rows.find(f=>f.id==='dogs');
  assert.equal(oldDogs.value,'gentle');
  assert.equal(oldDogs.options.find(o=>o.id==='gentle').label,'Gentle dogs only');
  assert.equal(publicProfileFields(rows).find(f=>f.id==='extra-field').value,'Custom legacy choice');
  assert.equal(publicProfileFields(rows).find(f=>f.id==='care-requirements').value,'Quiet home');
  assert.equal(publicProfileFields(rows).find(f=>f.id==='special-care').value,'Yes');
  assert.deepEqual(validateProfileFields(rows),rows);
  assert.equal(profileTemplates({optionSets,fieldDefinitions:definitions}).some(f=>f.id==='extra-field'),false);
  assert.equal(profileTemplates({optionSets}).find(f=>f.id==='dogs').options.some(o=>o.id==='gentle'),false);
  assert.deepEqual(profileTemplates({profileTemplates:[]}),[]);
  const catalog={profileTemplates:[clone(dogs)]};
  const draft=profileTemplates(catalog);draft[0].options[0].label='Local';
  assert.equal(catalog.profileTemplates[0].options[0].label,'Yes');
});

test('Snapshot schema persists empty arrays and validates field and option IDs, types, labels and selected values',async()=>{
  const fields=validateProfileFields([health,dogs]);
  const animal=new Animal({...legacy,profileFields:fields});
  await animal.validate();
  assert.deepEqual(animal.toObject().profileFields,fields);
  const catalog=new Adoption({...defaults,profileTemplates:[]});
  await catalog.validate();
  assert.deepEqual(catalog.toObject().profileTemplates,[]);
  assert.equal(new Adoption(defaults).toObject().profileTemplates,undefined);
  assert.equal(new Animal(legacy).toObject().profileFields,undefined);
  for(const invalid of [
    [health,health], [{...health,id:'$bad'}], [{...health,label:''}], [{...dogs,value:'missing'}],
    [{...dogs,options:[]}], [{...dogs,options:[dogs.options[0],dogs.options[0]]}],
    [{...dogs,options:[dogs.options[0],{id:'other',label:' YES '}]}],
    [{...health,options:dogs.options}], [{...health,value:'a'.repeat(251)}], [{...health,evil:true}],
    [health,{...health,id:'different',label:' DEWORMING '}],
  ]) assert.throws(()=>validateProfileFields(invalid),{status:400});
  assert.deepEqual(validateProfileFields([]),[]);
  assert.equal(publicProfileFields([{...dogs,options:dogs.options.map(o=>o.id==='supervised'?{...o,label:'Calm supervision'}:o)}])[0].value,'Calm supervision');
  const removed=animalContent({...legacy,profileFields:[]},false,optionSets,definitions);
  assert.deepEqual(removed.profileFields,[]);
  assert.equal(removed.health,undefined);
  assert.equal(removed.compatibility,undefined);
});

test('HTTP: global defaults, revision guards, animal snapshots, local deletion and public projection',async t=>{
  let catalog={key:'adoption',optionRevision:0,animalRevision:0,optionSets,fieldDefinitions:definitions};
  const records=new Map([[legacy._id,clone(legacy)]]);
  const query=row=>({lean:async()=>row?clone(row):null});
  t.mock.method(Admin,'findOne',()=>({select:async()=>({email:'test@example.invalid',role:'owner'})}));
  t.mock.method(Adoption,'findOne',()=>query(catalog));
  t.mock.method(Animal,'aggregate',async()=>[]);
  t.mock.method(Adoption,'findOneAndUpdate',(filter,update)=>{
    if(filter.optionRevision!==catalog.optionRevision)return query(null);
    catalog={...catalog,...clone(update.$set),optionRevision:catalog.optionRevision+1};
    return query(catalog);
  });
  t.mock.method(Adoption,'updateOne',async(filter)=>{
    if(filter.optionRevision!==catalog.optionRevision || filter.animalRevision!==catalog.animalRevision)return {modifiedCount:0};
    catalog.animalRevision++;
    return {modifiedCount:1};
  });
  t.mock.method(mongoose.connection,'transaction',async fn=>fn({}));
  t.mock.method(Animal,'findById',id=>query(records.get(id)));
  t.mock.method(Animal,'findOne',filter=>query([...records.values()].find(r=>r.slug===filter.slug&&r.published&&!r.archived)));
  t.mock.method(Animal,'create',async([data])=>{
    const doc=new Animal(data);await doc.validate();
    const row={...doc.toObject(),_id:String(doc._id)};
    records.set(row._id,row);return [doc];
  });
  t.mock.method(Animal,'findOneAndUpdate',(filter,update)=>{
    const old=records.get(String(filter._id));
    if(!old||old.revision!==filter.revision)return query(null);
    const row={...old,...clone(update.$set),revision:old.revision+1};
    records.set(row._id,row);return query(row);
  });
  process.env.CLIENT_ORIGIN='http://localhost:5173';
  const app=express();
  app.use('/api',requireTrustedOrigin,express.json(),routes);
  app.use((e,req,res,next)=>res.status(e.status||500).json({message:e.message}));
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base='http://127.0.0.1:'+server.address().port+'/api';
  async function request(url,method='GET',body,auth=true){
    const headers={origin:process.env.CLIENT_ORIGIN};
    if(auth)headers.cookie='kps_admin_session='+'a'.repeat(64);
    if(body && !(body instanceof FormData)){headers['content-type']='application/json';body=JSON.stringify(body);}
    const response=await fetch(base+url,{method,headers,body});
    return {status:response.status,data:await response.json()};
  }
  const form=body=>{const data=new FormData();data.append('content',JSON.stringify(body));return data;};
  const optionUrl='/admin/adoption/options';
  assert.equal((await request(optionUrl,'GET',undefined,false)).status,401);
  const original=await request(optionUrl+'?templates=true');
  assert.equal(original.status,200);
  assert.ok(original.data.templates.some(f=>f.id==='deworming'));
  const saved=await request(optionUrl,'PUT',{templates:[health,dogs],revision:0});
  assert.equal(saved.status,200,JSON.stringify(saved.data));
  assert.equal((await request(optionUrl,'PUT',{templates:[],revision:0})).status,409);
  assert.equal((await request(optionUrl,'PUT',{templates:[{...dogs,value:'bad'}],revision:1})).status,400);
  const before=await request('/admin/animals/'+legacy._id);
  assert.equal(before.data.profileFields.find(f=>f.id==='deworming').value,'Complete');
  const draft={name:'New pet',species:'Dog',age:'Adult',gender:'Female',images:[],published:true,featured:false,profileFields:clone(saved.data.templates),templateRevision:1};
  assert.equal((await request('/admin/animals','POST',form({...draft,templateRevision:0}))).status,409);
  const created=await request('/admin/animals','POST',form(draft));
  assert.equal(created.status,201,JSON.stringify(created.data));
  assert.deepEqual(created.data.profileFields,[health,dogs]);
  const id=created.data.id,slug=created.data.slug;
  const replacement={...dogs,label:'New global label',options:[{id:'yes',label:'New global choice'}],value:'yes'};
  assert.equal((await request(optionUrl,'PUT',{templates:[replacement],revision:1})).status,200);
  assert.deepEqual((await request('/admin/animals/'+id)).data.profileFields,[health,dogs]);
  assert.deepEqual((await request('/admin/animals/'+legacy._id)).data.profileFields,before.data.profileFields);
  const oldEdited=await request('/admin/animals/'+legacy._id,'PUT',form({name:legacy.name,species:legacy.species,age:legacy.age,gender:legacy.gender,images:[],published:true,featured:false,revision:0,profileFields:before.data.profileFields.filter(f=>f.id!=='deworming')}));
  assert.equal(oldEdited.status,200,JSON.stringify(oldEdited.data));
  assert.equal(records.get(legacy._id).health.deworming,'Complete');
  assert.equal((await request('/animals/'+legacy.slug)).data.profileFields.some(f=>f.id==='deworming'),false);
  const edited={...draft,profileFields:[{...dogs,label:'Local compatibility',options:[{id:'yes',label:'Friendly'}],value:''}],revision:created.data.revision};
  delete edited.templateRevision;
  const editedResponse=await request('/admin/animals/'+id,'PUT',form(edited));
  assert.equal(editedResponse.status,200,JSON.stringify(editedResponse.data));
  const publicAnimal=(await request('/animals/'+slug,'GET',undefined,false)).data;
  assert.deepEqual(publicAnimal.profileFields,[{id:'dogs',group:'compatibility',label:'Local compatibility',value:''}]);
  assert.equal(Object.hasOwn(publicAnimal.profileFields[0],'options'),false);
  assert.deepEqual((await request(optionUrl)).data.templates,[replacement]);
  assert.equal((await request('/admin/animals/'+id,'PUT',form(edited))).status,409);
  const completelyRemoved=await request('/admin/animals/'+id,'PUT',form({...edited,revision:editedResponse.data.revision,profileFields:[]}));
  assert.equal(completelyRemoved.status,200);
  assert.deepEqual((await request('/animals/'+slug,'GET',undefined,false)).data.profileFields,[]);
  assert.equal((await request(optionUrl,'PUT',{templates:[],revision:2})).status,200);
  assert.deepEqual((await request(optionUrl+'?templates=true')).data.templates,[]);
});
