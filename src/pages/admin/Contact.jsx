import { useAdminNavigationGuard } from './AdminLayout';
import { useSettings, contactDetails, orderedSocialLinks, socialPlatformName } from '../../services/settingsService';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpRight, Plus, Save, Trash2 } from 'lucide-react';
import { getAdminContact, updateContact } from '../../services/contactService';
import './Contact.css';

const tabs = [
  ['introduction', 'Introduction'],
  ['channels', 'Contact information'],
  ['form', 'Contact form'],
  ['help', 'Other ways to help'],
  ['urgent', 'Urgent contact'],
];
const cardRoutes = {
  'report-animal': '/report-rescue',
  'request-help': '/request-help',
  volunteer: '/volunteer',
  donate: '/donate',
};
const tokenHint = 'You can use {organization}, {email}, {phone} and {location}. These values come from Site Settings.';

function Field({ label, value, onChange, multiline = false, maxLength = 180, required = true, hint }) {
  const props = {
    value: value || '',
    onChange: event => onChange(event.target.value),
    maxLength,
    required,
  };
  return <label className="adm-cp-field">
    <span>{label}</span>
    {multiline ? <textarea {...props} rows={4} /> : <input {...props} type="text" />}
    {hint && <small className="adm-cp-hint">{hint}</small>}
  </label>;
}

export default function AdminContactPage() {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  const socialNames = orderedSocialLinks(settings.socialLinks).map(link => socialPlatformName(link)).join(', ');
  const [content, setContent] = useState(null);
  const [tab, setTab] = useState('introduction');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [attempt, setAttempt] = useState(0);
  const busy = useRef(false);
  useAdminNavigationGuard(dirty, saving);

  useEffect(() => {
    const controller = new AbortController();
    setContent(null);
    setError('');
    getAdminContact(controller.signal)
      .then(data => {
        if (controller.signal.aborted) return;
        setContent(data);
        setDirty(false);
        setError('');
      })
      .catch(err => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (!dirty) return;
    function beforeUnload(event) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty]);

  function change(update) {
    setContent(previous => {
      const next = structuredClone(previous);
      update(next);
      return next;
    });
    setDirty(true);
    setSuccess('');
  }

  function patch(section, key, value) {
    change(next => { next[section][key] = value; });
  }

  function field(section, key, label, options = {}) {
    return <Field label={label} value={content[section][key]} onChange={value => patch(section, key, value)} {...options} />;
  }

  function addTopic() {
    if (content.form.topics.length >= 20) return;
    change(next => {
      next.form.topics.push({ id: `topic-${crypto.randomUUID().slice(0, 8)}`, label: 'New enquiry topic' });
    });
  }

  function renameTopic(id, label) {
    change(next => {
      next.form.topics = next.form.topics.map(topic => topic.id === id ? { ...topic, label } : topic);
    });
  }

  function moveTopic(index, delta) {
    change(next => {
      const topics = next.form.topics;
      [topics[index], topics[index + delta]] = [topics[index + delta], topics[index]];
    });
  }

  function removeTopic(id) {
    if (content.form.topics.length <= 1) return;
    if (!window.confirm('Delete this enquiry topic? Past enquiries keep their stored topic information.')) return;
    change(next => {
      next.form.topics = next.form.topics.filter(topic => topic.id !== id);
    });
  }

  async function save(event) {
    event.preventDefault();
    if (!content || busy.current) return;
    busy.current = true;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      if (!content.form.topics.length) {
        setTab('form');
        throw new Error('Add at least one enquiry topic.');
      }
      if (content.form.topics.some(topic => !topic.label.trim())) {
        setTab('form');
        throw new Error('Every enquiry topic needs a label.');
      }
      const saved = await updateContact(content);
      setContent(saved);
      setDirty(false);
      setSuccess('Contact page saved. The public Contact page is now updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
      busy.current = false;
    }
  }

  function renderSection() {
    switch (tab) {
      case 'introduction':
        return <div className="adm-cp-fields">
          {field('introduction', 'label', 'Section label', { maxLength: 80 })}
          {field('introduction', 'heading', 'Main heading', { maxLength: 120 })}
          {field('introduction', 'highlightedText', 'Highlighted heading text', { maxLength: 120, required: false })}
          {field('introduction', 'description', 'Introduction paragraph', { multiline: true, maxLength: 1000, hint: tokenHint })}
        </div>;
      case 'channels':
        return <div className="adm-cp-fields">
          <div className="adm-cp-note">
            <strong>Contact details come from Site Settings.</strong>
            <p>Phone number, email address, base location and social media links are read from Site Settings. They are not duplicated here. Only labels and supporting descriptions are edited on this page.</p>
            <dl className="adm-cp-facts">
              <div><dt>Phone</dt><dd>{contact.phone}</dd></div>
              <div><dt>Email</dt><dd>{contact.email}</dd></div>
              <div><dt>Base location</dt><dd>{contact.address}</dd></div>
              <div><dt>Social channels</dt><dd>{socialNames || 'None configured'}</dd></div>
            </dl>
          </div>
          <div className="adm-cp-grid">
            {field('channels', 'callLabel', 'Phone channel label', { maxLength: 80 })}
            {field('channels', 'callHint', 'Phone channel description', { maxLength: 180 })}
            {field('channels', 'emailLabel', 'Email channel label', { maxLength: 80 })}
            {field('channels', 'emailHint', 'Email channel description', { maxLength: 180 })}
            {field('channels', 'locationLabel', 'Location channel label', { maxLength: 80 })}
            {field('channels', 'locationHint', 'Visit information', { maxLength: 180 })}
            {field('channels', 'socialHint', 'Social channel description', { maxLength: 180 })}
          </div>
        </div>;
      case 'form':
        return <div className="adm-cp-fields">
          <div className="adm-cp-subcard">
            <h3>Form heading</h3>
            <div className="adm-cp-grid">
              {field('form', 'label', 'Section label', { maxLength: 80 })}
              {field('form', 'heading', 'Form heading', { maxLength: 120 })}
            </div>
            {field('form', 'description', 'Form description', { multiline: true, maxLength: 1000, hint: tokenHint })}
          </div>
          <div className="adm-cp-subcard">
            <h3>Field labels and help text</h3>
            <p className="adm-cp-hint">Full name, email address, mobile number, topic and message are all required.</p>
            <div className="adm-cp-grid">
              {field('form', 'nameLabel', 'Full name label', { maxLength: 80 })}
              {field('form', 'nameHelp', 'Full name help text', { maxLength: 180, required: false })}
              {field('form', 'emailLabel', 'Email label', { maxLength: 80 })}
              {field('form', 'emailHelp', 'Email help text', { maxLength: 180, required: false })}
              {field('form', 'phoneLabel', 'Mobile number label', { maxLength: 80 })}
              {field('form', 'phoneHelp', 'Mobile number help text', { maxLength: 180, required: false })}
              {field('form', 'topicLabel', 'Topic label', { maxLength: 80 })}
              {field('form', 'topicHelp', 'Topic help text', { maxLength: 180, required: false })}
              {field('form', 'messageLabel', 'Message label', { maxLength: 80 })}
              {field('form', 'messageHelp', 'Message help text', { maxLength: 180, required: false })}
            </div>
          </div>
          <div className="adm-cp-subcard">
            <h3>Privacy notice and submission</h3>
            <div className="adm-cp-grid">
              {field('form', 'privacyLinkText', 'Privacy link text', { maxLength: 60 })}
              {field('form', 'submitText', 'Submit button text', { maxLength: 60 })}
            </div>
            {field('form', 'privacyNotice', 'Privacy notice', { multiline: true, maxLength: 300, hint: 'The Privacy Policy link is added automatically after this text.' })}
            {field('form', 'successMessage', 'Success message', { multiline: true, maxLength: 500, hint: 'Shown only after the enquiry is saved to the database.' })}
          </div>
          <div className="adm-cp-subcard">
            <div className="adm-cp-row">
              <h3>Enquiry topics ({content.form.topics.length})</h3>
              <button type="button" className="adm-cp-secondary" onClick={addTopic} disabled={content.form.topics.length >= 20}><Plus size={18} /> Add topic</button>
            </div>
            <p className="adm-cp-hint">Each topic has a stable internal ID. Renaming or deleting a topic does not delete or change past enquiries. Topic IDs are stored with each enquiry.</p>
            {content.form.topics.map((topic, index) => <div key={topic.id} className="adm-cp-topic">
              <div className="adm-cp-topic-head">
                <code className="adm-cp-topic-id">{topic.id}</code>
                <div className="adm-cp-icon-actions">
                  <button type="button" className="adm-cp-icon-button" aria-label="Move topic up" disabled={index === 0} onClick={() => moveTopic(index, -1)}><ArrowUp size={17} /></button>
                  <button type="button" className="adm-cp-icon-button" aria-label="Move topic down" disabled={index === content.form.topics.length - 1} onClick={() => moveTopic(index, 1)}><ArrowDown size={17} /></button>
                  <button type="button" className="adm-cp-icon-button adm-cp-delete" aria-label="Delete topic" disabled={content.form.topics.length <= 1} onClick={() => removeTopic(topic.id)}><Trash2 size={17} /></button>
                </div>
              </div>
              <Field label="Topic label" value={topic.label} maxLength={100} onChange={value => renameTopic(topic.id, value)} />
            </div>)}
          </div>
        </div>;
      case 'help':
        return <div className="adm-cp-fields">
          {field('help', 'label', 'Section label', { maxLength: 80 })}
          {field('help', 'heading', 'Section heading', { maxLength: 120 })}
          {field('help', 'description', 'Section description (optional)', { multiline: true, maxLength: 1000, required: false, hint: 'Leave empty to hide this paragraph.' })}
          <p className="adm-cp-hint">Icons and destination links are fixed. Card titles and descriptions can be edited.</p>
          {content.help.cards.map((card, index) => <div key={card.key} className="adm-cp-subcard">
            <div className="adm-cp-row">
              <h3>Card {String(index + 1).padStart(2, '0')}</h3>
              <span className="adm-cp-route">{cardRoutes[card.key] || card.key}</span>
            </div>
            <div className="adm-cp-grid">
              <Field label="Card title" value={card.title} maxLength={120} onChange={value => change(next => { next.help.cards[index].title = value; })} />
              <Field label="Card description" value={card.description} maxLength={500} onChange={value => change(next => { next.help.cards[index].description = value; })} />
            </div>
          </div>)}
        </div>;
      case 'urgent':
        return <div className="adm-cp-fields">
          {field('urgent', 'heading', 'Urgent contact heading', { maxLength: 120 })}
          {field('urgent', 'message', 'Supporting message', { multiline: true, maxLength: 500, hint: 'Use {phone} where the Site Settings phone number should appear as a call link.' })}
          <div className="adm-cp-note">
            <strong>Phone number comes from Site Settings.</strong>
            <p>The call link uses the current phone number: {contact.phone}. Change it in Site Settings to update this message.</p>
          </div>
        </div>;
      default:
        return null;
    }
  }

  return (
    <div className="adm-cp">
      <header className="adm-cp-heading">
        <div>
          <span className="adm-cp-kicker">WEBSITE / CONTACT PAGE</span>
          <h1>Contact Page</h1>
          <p>Manage Contact page text, form labels, enquiry topics and help links.</p>
        </div>
        <Link className="adm-cp-secondary" to="/contact" target="_blank" rel="noopener noreferrer">View page <ArrowUpRight size={18} /></Link>
      </header>
      {!content ? (
        <div className="adm-cp-panel">
          {error ? <><p role="alert" className="adm-cp-error">{error}</p><button className="adm-cp-secondary" type="button" onClick={() => { setError(''); setAttempt(value => value + 1); }}>Try again</button></> : <p role="status">Loading contact page content…</p>}
        </div>
      ) : (
        <form onSubmit={save} className="adm-cp-form">
          <nav className="adm-cp-tabs" aria-label="Contact page sections">
            {tabs.map(([key, label]) => (
              <button key={key} type="button" disabled={saving} aria-pressed={tab === key} className={tab === key ? 'adm-cp-tab adm-cp-tab--active' : 'adm-cp-tab'} onClick={() => setTab(key)}>{label}</button>
            ))}
          </nav>
          <section className="adm-cp-panel" aria-labelledby="adm-cp-section-title">
            <div className="adm-cp-panel-head">
              <h2 id="adm-cp-section-title">{tabs.find(([key]) => key === tab)?.[1]}</h2>
              <span>{dirty ? 'Unsaved changes' : 'Up to date'}</span>
            </div>
            <fieldset disabled={saving} className="adm-cp-fieldset">
              {renderSection()}
            </fieldset>
          </section>
          <div className="adm-cp-savebar">
            <div>
              {success && <p className="adm-cp-success" role="status">{success}</p>}
              {error && <p className="adm-cp-error" role="alert">{error}</p>}
              {!error && !success && <p>{dirty ? 'Changes are published when you save.' : 'No unsaved changes.'}</p>}
              {content.updatedAt && <span className="adm-cp-hint">Last saved: {new Date(content.updatedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })}</span>}
            </div>
            <div className="adm-cp-save-actions">
              <button type="button" className="adm-cp-secondary" disabled={!dirty || saving} onClick={() => {
                if (!window.confirm('Discard unsaved edits and reload the saved page?')) return;
                setContent(null);
                setError('');
                setSuccess('');
                setAttempt(value => value + 1);
              }}>Discard changes</button>
              <button type="submit" className="adm-cp-primary" disabled={!dirty || saving}><Save size={19} /> {saving ? 'Saving…' : 'Save changes'}</button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
