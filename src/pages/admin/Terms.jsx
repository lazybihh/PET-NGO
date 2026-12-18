import { useAdminNavigationGuard } from './AdminLayout';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpRight, Plus, Save, Trash2 } from 'lucide-react';
import { getAdminPolicy, savePolicy, publishPolicy } from '../../services/policyService';
import './Terms.css';

const tokenHint = 'You can use {organization}, {email}, {phone} and {location}. These values come from Site Settings.';

function Field({ label, value, onChange, multiline = false, maxLength = 180, required = true, hint }) {
  const props = { value: value || '', onChange: event => onChange(event.target.value), maxLength, required };
  return <label className="adm-tm-field">
    <span>{label}</span>
    {multiline ? <textarea {...props} rows={4} /> : <input {...props} type="text" />}
    {hint && <small className="adm-tm-hint">{hint}</small>}
  </label>;
}

function ParagraphsAndList({ section, onChange }) {
  function setParagraph(index, value) {
    onChange(next => { next.paragraphs[index] = value; });
  }
  function addParagraph() {
    if (section.paragraphs.length >= 8) return;
    onChange(next => { next.paragraphs.push(''); });
  }
  function removeParagraph(index) {
    if (section.paragraphs.length <= 1) return;
    onChange(next => { next.paragraphs.splice(index, 1); });
  }
  function setItem(index, value) {
    onChange(next => { next.list[index] = value; });
  }
  function addItem() {
    if ((section.list || []).length >= 12) return;
    onChange(next => { if (!next.list) next.list = []; next.list.push(''); });
  }
  function removeItem(index) {
    onChange(next => { next.list.splice(index, 1); });
  }
  return <>
    <div className="adm-tm-subhead">
      <strong>Paragraphs ({section.paragraphs.length}/8)</strong>
      <button type="button" className="adm-tm-secondary" onClick={addParagraph} disabled={section.paragraphs.length >= 8}><Plus size={16} /> Add paragraph</button>
    </div>
    {section.paragraphs.map((paragraph, index) => <div key={index} className="adm-tm-inline-field">
      <Field label={`Paragraph ${index + 1}`} value={paragraph} multiline maxLength={3000} onChange={value => setParagraph(index, value)} />
      <button type="button" className="adm-tm-icon-button adm-tm-delete" aria-label={`Remove paragraph ${index + 1}`} disabled={section.paragraphs.length <= 1} onClick={() => removeParagraph(index)}><Trash2 size={17} /></button>
    </div>)}
    <div className="adm-tm-subhead">
      <strong>Bullet list items ({(section.list || []).length}/12, optional)</strong>
      <button type="button" className="adm-tm-secondary" onClick={addItem} disabled={(section.list || []).length >= 12}><Plus size={16} /> Add list item</button>
    </div>
    {(section.list || []).length === 0 && <p className="adm-tm-hint">No list items. Add items to show a bullet list after the paragraphs.</p>}
    {(section.list || []).map((item, index) => <div key={index} className="adm-tm-inline-field">
      <Field label={`List item ${index + 1}`} value={item} maxLength={1000} onChange={value => setItem(index, value)} />
      <button type="button" className="adm-tm-icon-button adm-tm-delete" aria-label={`Remove list item ${index + 1}`} onClick={() => removeItem(index)}><Trash2 size={17} /></button>
    </div>)}
  </>;
}

const formatDate = value => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }) : 'Not published yet';

export default function AdminTerms() {
  const [record, setRecord] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [attempt, setAttempt] = useState(0);
  const busy = useRef(false);
  const content = record?.content;
  useAdminNavigationGuard(dirty, saving || publishing);

  useEffect(() => {
    const controller = new AbortController();
    setRecord(null);
    setError('');
    getAdminPolicy('terms', controller.signal)
      .then(data => {
        if (controller.signal.aborted) return;
        setRecord(data);
        setDirty(false);
        setConfirmPublish(false);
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
    setRecord(previous => {
      const next = structuredClone(previous);
      update(next.content);
      return next;
    });
    setDirty(true);
    setSuccess('');
    setConfirmPublish(false);
  }

  function addSection() {
    change(next => {
      if (next.sections.length >= 30) return;
      next.sections.push({ id: crypto.randomUUID(), heading: '', paragraphs: [''], list: [] });
    });
  }

  function moveSection(index, delta) {
    change(next => {
      const list = next.sections;
      [list[index], list[index + delta]] = [list[index + delta], list[index]];
    });
  }

  function removeSection(id) {
    if (!window.confirm('Remove this section? Changes are applied when you save your draft.')) return;
    change(next => { next.sections = next.sections.filter(section => section.id !== id); });
  }

  async function saveDraft(event) {
    event?.preventDefault();
    if (!record || busy.current) return;
    busy.current = true;
    setSaving(true);
    setError('');
    setSuccess('');
    setConfirmPublish(false);
    try {
      const saved = await savePolicy('terms', content, record.revision);
      setRecord(saved);
      setDirty(false);
      setSuccess('Draft saved. The public page is not changed until you publish this version.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
      busy.current = false;
    }
  }

  async function publish() {
    if (!record || busy.current || dirty) return;
    busy.current = true;
    setPublishing(true);
    setError('');
    setSuccess('');
    try {
      const saved = await publishPolicy('terms', record.revision);
      setRecord(saved);
      setDirty(false);
      setConfirmPublish(false);
      setSuccess('Terms & conditions were published. The public page now shows this version and its last-published date.');
    } catch (err) {
      setError(err.message);
      setConfirmPublish(false);
    } finally {
      setPublishing(false);
      busy.current = false;
    }
  }

  return (
    <div className="adm-tm">
      <header className="adm-tm-heading">
        <div>
          <span className="adm-tm-kicker">SETTINGS / TERMS &amp; CONDITIONS</span>
          <h1>Terms &amp; Conditions</h1>
          <p>Edit the terms draft and publish approved versions.</p>
        </div>
        <Link className="adm-tm-secondary" to="/terms" target="_blank" rel="noopener noreferrer">View page <ArrowUpRight size={18} /></Link>
      </header>
      {!record ? (
        <div className="adm-tm-panel">
          {error ? <><p role="alert" className="adm-tm-error">{error}</p><button className="adm-tm-secondary" type="button" onClick={() => { setError(''); setAttempt(value => value + 1); }}>Try again</button></> : <p role="status">Loading terms &amp; conditions…</p>}
        </div>
      ) : (
        <form onSubmit={saveDraft} className="adm-tm-form">
          <section className="adm-tm-panel">
            <div className="adm-tm-panel-head">
              <h2>Publishing</h2>
              <span>Published version {record.publishedVersion || 0}</span>
            </div>
            <div className="adm-tm-status">
              <p><strong>Status:</strong> {record.published ? `Published ${formatDate(record.publishedAt)}${record.publishedBy ? ` by ${record.publishedBy}` : ''}` : 'Not published yet'}</p>
              {!record.published && <p className="adm-tm-notice">No approved version exists yet. Visitors see a notice that these terms have not been published.</p>}
              {record.published && record.hasUnpublishedChanges && <p className="adm-tm-notice">Draft changes are not published. The public page still shows the last published version.</p>}
              {record.published && !record.hasUnpublishedChanges && <p className="adm-tm-hint">The public page matches the current saved draft.</p>}
            </div>
            <div className="adm-tm-publish-actions">
              <button type="button" className="adm-tm-primary" disabled={dirty || saving || publishing} onClick={() => setConfirmPublish(true)}>{publishing ? 'Publishing…' : 'Publish new version'}</button>
              {dirty && <span className="adm-tm-hint">Save your draft before publishing.</span>}
            </div>
            {confirmPublish && <div className="adm-tm-confirm" role="group" aria-label="Confirm publishing">
              <p><strong>Publish this version?</strong> The public page will show this content and today’s date as the last-published date. Your administrator account is recorded as the approver. Draft edits must be explicitly published to become the public terms.</p>
              <div className="adm-tm-actions">
                <button type="button" className="adm-tm-secondary" disabled={publishing} onClick={() => setConfirmPublish(false)}>Cancel</button>
                <button type="button" className="adm-tm-primary" disabled={publishing} onClick={publish}>{publishing ? 'Publishing…' : 'Confirm publish'}</button>
              </div>
            </div>}
          </section>

          <section className="adm-tm-panel">
            <div className="adm-tm-panel-head">
              <h2>Page heading</h2>
              <span>Draft content</span>
            </div>
            <fieldset disabled={saving || publishing} className="adm-tm-fieldset">
              <Field label="Section label" value={content.label} maxLength={80} onChange={value => change(next => { next.label = value; })} />
              <Field label="Page title" value={content.title} maxLength={180} onChange={value => change(next => { next.title = value; })} />
              <Field label="Introduction" value={content.introduction} multiline maxLength={3000} hint={tokenHint} onChange={value => change(next => { next.introduction = value; })} />
            </fieldset>
          </section>

          <section className="adm-tm-panel">
            <div className="adm-tm-panel-head">
              <h2>Content sections ({content.sections.length})</h2>
              <button type="button" className="adm-tm-secondary" disabled={saving || publishing || content.sections.length >= 30} onClick={addSection}><Plus size={18} /> Add section</button>
            </div>
            <fieldset disabled={saving || publishing} className="adm-tm-fieldset">
              <p className="adm-tm-hint">Section numbers are generated automatically on the public page. {tokenHint}</p>
              {content.sections.length === 0 && <div className="adm-tm-empty">No content sections yet. Add a section to begin.</div>}
              {content.sections.map((section, index) => <section key={section.id} className="adm-tm-subcard">
                <div className="adm-tm-row">
                  <h3>Section {String(index + 1).padStart(2, '0')}</h3>
                  <div className="adm-tm-icon-actions">
                    <button type="button" className="adm-tm-icon-button" aria-label="Move section up" disabled={!index} onClick={() => moveSection(index, -1)}><ArrowUp size={18} /></button>
                    <button type="button" className="adm-tm-icon-button" aria-label="Move section down" disabled={index === content.sections.length - 1} onClick={() => moveSection(index, 1)}><ArrowDown size={18} /></button>
                    <button type="button" className="adm-tm-icon-button adm-tm-delete" aria-label="Remove section" onClick={() => removeSection(section.id)}><Trash2 size={18} /></button>
                  </div>
                </div>
                <Field label="Heading" value={section.heading} maxLength={180} onChange={value => change(next => { next.sections[index].heading = value; })} />
                <ParagraphsAndList section={section} onChange={update => change(next => update(next.sections[index]))} />
              </section>)}
            </fieldset>
          </section>

          <section className="adm-tm-panel">
            <div className="adm-tm-panel-head">
              <h2>Contact callout</h2>
              <span>Organization details come from Site Settings</span>
            </div>
            <fieldset disabled={saving || publishing} className="adm-tm-fieldset">
              <div className="adm-tm-grid">
                <Field label="Callout heading" value={content.cta.heading} maxLength={150} onChange={value => change(next => { next.cta.heading = value; })} />
                <Field label="Button text" value={content.cta.buttonText} maxLength={80} onChange={value => change(next => { next.cta.buttonText = value; })} />
              </div>
              <Field label="Callout description" value={content.cta.description} multiline maxLength={1000} hint={tokenHint} onChange={value => change(next => { next.cta.description = value; })} />
            </fieldset>
          </section>

          <div className="adm-tm-savebar">
            <div>
              {success && <p className="adm-tm-success" role="status">{success}</p>}
              {error && <p className="adm-tm-error" role="alert">{error}</p>}
              {!error && !success && <p>{dirty ? 'Unsaved draft changes.' : 'No unsaved changes.'}</p>}
              {record.updatedAt && <span className="adm-tm-hint">Last saved: {formatDate(record.updatedAt)}</span>}
            </div>
            <div className="adm-tm-save-actions">
              <button type="button" className="adm-tm-secondary" disabled={!dirty || saving || publishing} onClick={() => {
                if (!window.confirm('Discard unsaved edits and reload the saved draft?')) return;
                setRecord(null);
                setError('');
                setSuccess('');
                setAttempt(value => value + 1);
              }}>Discard changes</button>
              <button type="submit" className="adm-tm-primary" disabled={!dirty || saving || publishing}><Save size={19} /> {saving ? 'Saving…' : 'Save draft'}</button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
