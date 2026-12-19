import test from 'node:test';
import assert from 'node:assert/strict';
import { getInvolvedDefaults, validateGetInvolvedContent, publicGetInvolvedContent } from '../models/GetInvolved.js';
import Request, { canTransition, referencePrefixes } from '../models/InvolvementRequest.js';
const fixture = () => ({type:'report-human', requestId:'a'.repeat(36), reference:'HRES-TEST', name:'Test reporter', phone:'9876543210', locality:'Test locality', reportCategoryId:'road-accident', reportCategoryLabel:'Road accident', description:'Person needs assistance'});
test('Human content validates and filters inactive categories independently', () => {
 const content = structuredClone(getInvolvedDefaults['report-human']);
 content.form.reportCategories[0].active = false;
 const clean = validateGetInvolvedContent('report-human',content);
 assert.equal(publicGetInvolvedContent(clean).form.reportCategories.length,3);
 assert.equal(Object.hasOwn(clean.form,'animalTypes'),false);
 assert.equal(getInvolvedDefaults['report-animal'].form.reportCategories.length,4);
});
test('Human request validates without animal fields and permits up to three private photos', async () => {
 await new Request(fixture()).validate();
 const photos = ['a','b','c','d'].map(value => value.repeat(36)+'.webp');
 await new Request({...fixture(),photoFilename:photos[0],photoFilenames:photos.slice(0,3)}).validate();
 await new Request({...fixture(),photoFilename:photos[0]}).validate();
 await assert.rejects(new Request({...fixture(),photoFilenames:photos}).validate(),/three/);
 await assert.rejects(new Request({...fixture(),photoFilenames:[photos[0],photos[0]]}).validate(),/distinct/);
 await assert.rejects(new Request({...fixture(),photoFilenames:['../../bad.webp']}).validate(),/invalid|match/i);
 await assert.rejects(new Request({...fixture(),animalCount:1}).validate(),/not accepted/);
 await assert.rejects(new Request({...fixture(),reportCategoryId:undefined}).validate(),/required/);
 assert.equal(canTransition('report-human','new','assigned'),true);
 assert.equal(canTransition('report-human','new','resolved'),false);
 assert.equal(referencePrefixes['report-human'],'HRES');
});
