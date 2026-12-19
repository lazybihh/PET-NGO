import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Home, defaults } from '../models/Home.js';
import Contact, { contactDefaults, initializeContact } from '../models/Contact.js';
import { initializeHome } from '../models/Home.js';
import { policyDefaults } from '../models/Policies.js';
test('Rescue shortcuts use inclusive defaults and preserve stable contact card keys', async () => {
  assert.equal(defaults.actions[0].title, 'Report a Rescue');
  assert.equal(contactDefaults.help.cards.find(c => c.key === 'report-animal').title, 'Report a rescue');
  await new Home(defaults).validate();
  await new Contact(contactDefaults).validate();
  assert.match(policyDefaults.privacy.sections[0].paragraphs[0], /human rescue reports/);
});
test('Startup copy updates use exact legacy matches and increment revisions', async () => {
  const originals = [Home.init, Home.updateOne, Home.findOne, Contact.init, Contact.updateOne];
  const homeCalls = [], contactCalls = [];
  try {
    Home.init = Contact.init = async () => {};
    Home.findOne = () => ({ lean: async () => ({ ...structuredClone(defaults), welfareSplitApplied: true }) });
    Home.updateOne = async (...args) => { homeCalls.push(args); return { matchedCount: 1 }; };
    Contact.updateOne = async (...args) => { contactCalls.push(args); return { matchedCount: 1 }; };
    // ContactEnquiry.init is also stubbed to avoid connecting to MongoDB.
    const { ContactEnquiry } = await import('../models/Contact.js');
    const init = ContactEnquiry.init;
    ContactEnquiry.init = async () => {};
    try { await initializeHome(); await initializeContact(); } finally { ContactEnquiry.init = init; }
    assert.equal(homeCalls[1][0]['actions.0.title'], 'Report an Animal');
    assert.equal(homeCalls[1][0]['actions.0.text'], 'Inform us about an animal in need.');
    assert.equal(homeCalls[1][1].$inc.revision, 1);
    assert.equal(contactCalls[1][0]['help.cards'].$elemMatch.key, 'report-animal');
    assert.equal(contactCalls[1][0]['help.cards'].$elemMatch.title, 'Report an animal in need');
    assert.equal(contactCalls[1][1].$inc.revision, 1);
  } finally { [Home.init, Home.updateOne, Home.findOne, Contact.init, Contact.updateOne] = originals; }
});
