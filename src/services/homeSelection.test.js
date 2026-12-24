import test from 'node:test';
import assert from 'node:assert/strict';
import { selectHomeAnimals, selectHomeGallery } from './homeSelection.js';

const automatic = {automatic:true,ids:[]};
const manual = ids=>({automatic:false,ids});
const home = selection=>({
  banners:[{file:'/images/banner.jpg'}],
  homepage:{adoptionImage:'/images/adopt.jpg'},
  work:{animalPanelImage:'/images/panel.jpg',humanPanelImage:''},
  featured:{gallery:selection},
});
const animal=(id,overrides={})=>({id,status:'available',published:true,featured:true,...overrides});
const photo=(id,categoryId,src,overrides={})=>({id,categoryId,src,published:true,...overrides});

test('Featured animal picks preserve manual order, ignore unavailable records and cap automatic selections',()=>{
  const records=[animal('one'),animal('draft',{published:false}),animal('pending',{status:'pending'}),animal('archived',{archived:true}),animal('two',{featured:false}),animal('three'),animal('four'),animal('five'),animal('six')];
  assert.deepEqual(selectHomeAnimals(records,automatic).map(r=>r.id),['one','three','four','five']);
  const selection=manual(['two','pending','missing','one','draft']);
  const before=structuredClone(selection);
  assert.deepEqual(selectHomeAnimals(records,selection).map(r=>r.id),['two','one']);
  assert.deepEqual(selection,before);
});

test('Automatic gallery picks skip used and duplicate image URLs and alternate categories',()=>{
  const pics=[
    photo('banner','rescue','/images/banner.jpg'),photo('pet','feeding','/images/pet.jpg'),
    photo('panel','rescue','/images/panel.jpg'),photo('r1','rescue','/images/r1.jpg'),
    photo('r2','rescue','/images/r2.jpg'),photo('f1','feeding','/images/f1.jpg'),
    photo('dup','feeding','https://example.test/images/r1.jpg'),
    photo('draft','feeding','/images/draft.jpg',{published:false}),
    photo('f2','feeding','/images/f2.jpg'),photo('missing','rescue',''),
    photo('other','__proto__','/images/other.jpg'),photo('r3','rescue','/images/r3.jpg'),
  ];
  const resolve=s=>new URL(s,'https://example.test').href;
  const chosen=selectHomeGallery(pics,home(automatic),[{images:['/images/pet.jpg']}],resolve);
  assert.deepEqual(chosen.map(r=>r.id),['r1','f1','other','r2','f2']);
});

test('Manual gallery order remains explicit and stored IDs survive missing records',()=>{
  const selection=manual(['second','missing','draft','first']);
  const before=structuredClone(selection);
  const records=[photo('first','rescue','/images/banner.jpg'),photo('second','feeding','/images/f.jpg'),photo('draft','feeding','/images/draft.jpg',{published:false})];
  assert.deepEqual(selectHomeGallery(records,home(selection),[]).map(r=>r.id),['second','first']);
  assert.deepEqual(selection,before);
  assert.deepEqual(selectHomeGallery(records,home(manual([])),[]),[]);
});
