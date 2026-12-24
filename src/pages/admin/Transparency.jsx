import { useAdminNavigationGuard } from './AdminLayout';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpRight, FileText, Plus, Save, Trash2, Upload, X } from 'lucide-react';
import { getAdminPolicy, savePolicy, policyDocumentUrl, documentCategoryLabels } from '../../services/policyService';
import './Transparency.css';

const tokenHint = 'You can use {organization}, {email}, {phone} and {location}. These values come from Site Settings.';
const maxPdf = 10 * 1024 * 1024;

function Field({ label, value, onChange, multiline = false, maxLength = 180, required = true, hint }) {
  const props = { value: value || '', onChange: event => onChange(event.target.value), maxLength, required };
  return <label className="adm-tp-field">
    <span>{label}</span>
    {multiline ? <textarea {...props} rows={4} /> : <input {...props} type="text" />}
    {hint && <small className="adm-tp-hint">{hint}</small>}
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
    <div className="adm-tp-subhead">
      <strong>Paragraphs ({section.paragraphs.length}/8)</strong>
      <button type="button" className="adm-tp-secondary" onClick={addParagraph} disabled={section.paragraphs.length >= 8}><Plus size={16} /> Add paragraph</button>
    </div>
    {section.paragraphs.map((paragraph, index) => <div key={index} className="adm-tp-inline-field">
      <Field label={`Paragraph ${index + 1}`} value={paragraph} multiline maxLength={3000} onChange={value => setParagraph(index, value)} />
      <button type="button" className="adm-tp-icon-button adm-tp-delete" aria-label={`Remove paragraph ${index + 1}`} disabled={section.paragraphs.length <= 1} onClick={() => removeParagraph(index)}><Trash2 size={17} /></button>
    </div>)}
    <div className="adm-tp-subhead">
      <strong>Bullet list items ({(section.list || []).length}/12, optional)</strong>
      <button type="button" className="adm-tp-secondary" onClick={addItem} disabled={(section.list || []).length >= 12}><Plus size={16} /> Add list item</button>
    </div>
    {(section.list || []).length === 0 && <p className="adm-tp-hint">No list items. Add items to show a bullet list after the paragraphs.</p>}
    {(section.list || []).map((item, index) => <div key={index} className="adm-tp-inline-field">
      <Field label={`List item ${index + 1}`} value={item} maxLength={1000} onChange={value => setItem(index, value)} />
      <button type="button" className="adm-tp-icon-button adm-tp-delete" aria-label={`Remove list item ${index + 1}`} onClick={() => removeItem(index)}><Trash2 size={17} /></button>
    </div>)}
  </>;
}

export default function AdminTransparency() {
  const [record, setRecord] = useState(null);
  const [files, setFiles] = useState({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [attempt, setAttempt] = useState(0);
  const busy = useRef(false);
  const content = record?.content;
  useAdminNavigationGuard(dirty, saving);

  useEffect(() => {
    const controller = new AbortController();
    setRecord(null);
    setError('');
    getAdminPolicy('transparency', controller.signal)
      .then(data => {
        if (controller.signal.aborted) return;
        setRecord(data);
        setFiles({});
        setDirty(false);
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
  }

  function selectFile(docId, file) {
    if (!file) return;
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setError('Only PDF documents are accepted.');
      return;
    }
    if (file.size > maxPdf) {
      setError('Choose a PDF document up to 10 MB.');
      return;
    }
    setError('');
    setFiles(previous => ({ ...previous, [`document:${docId}`]: file }));
    setDirty(true);
    setSuccess('');
  }

  function cancelFile(docId) {
    setFiles(previous => {
      const next = { ...previous };
      delete next[`document:${docId}`];
      return next;
    });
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
    if (!window.confirm('Remove this section? Changes are applied when you save.')) return;
    change(next => { next.sections = next.sections.filter(section => section.id !== id); });
  }

  function addDocument() {
    change(next => {
      if ((next.documents || []).length >= 12) return;
      if (!next.documents) next.documents = [];
      next.documents.push({
        id: crypto.randomUUID(), title: '', description: '', category: 'other', year: '', fileUrl: '', published: false, order: next.documents.length,
      });
    });
  }

  function moveDocument(index, delta) {
    change(next => {
      const list = next.documents;
      [list[index], list[index + delta]] = [list[index + delta], list[index]];
      list.forEach((doc, order) => { doc.order = order; });
    });
  }

  function removeDocument(doc) {
    if (!window.confirm('Remove this document? When saved, an uploaded PDF that is no longer used is deleted.')) return;
    cancelFile(doc.id);
    change(next => {
      next.documents = next.documents.filter(item => item.id !== doc.id).map((item, order) => ({ ...item, order }));
    });
  }

  async function save(event) {
    event.preventDefault();
    if (!record || busy.current) return;
    busy.current = true;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const saved = await savePolicy('transparency', content, record.revision, files);
      setRecord(saved);
      setFiles({});
      setDirty(false);
      setSuccess('Transparency page saved. The public page is now updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
      busy.current = false;
    }
  }

  return (
    <div className="adm-tp">
      <header className="adm-tp-heading">
        <div>
          <span className="adm-tp-kicker">SETTINGS / TRANSPARENCY</span>
          <h1>Transparency</h1>
          <p>Manage commitments, content sections, supporting documents and the contact callout.</p>
        </div>
        <Link className="adm-tp-secondary" to="/transparency" target="_blank" rel="noopener noreferrer">View page <ArrowUpRight size={18} /></Link>
      </header>
      {!record ? (
        <div className="adm-tp-panel">
          {error ? <><p role="alert" className="adm-tp-error">{error}</p><button className="adm-tp-secondary" type="button" onClick={() => { setError(''); setAttempt(value => value + 1); }}>Try again</button></> : <p role="status">Loading transparency content…</p>}
        </div>
      ) : (
        <form onSubmit={save} className="adm-tp-form">
          <section className="adm-tp-panel">
            <div className="adm-tp-panel-head">
              <h2>Page heading</h2>
              <span>Changes are published when you save</span>
            </div>
            <fieldset disabled={saving} className="adm-tp-fieldset">
              <Field label="Section label" value={content.label} maxLength={80} onChange={value => change(next => { next.label = value; })} />
              <Field label="Page heading" value={content.title} maxLength={180} onChange={value => change(next => { next.title = value; })} />
              <Field label="Introduction" value={content.introduction} multiline maxLength={3000} hint={tokenHint} onChange={value => change(next => { next.introduction = value; })} />
            </fieldset>
          </section>

          <section className="adm-tp-panel">
            <div className="adm-tp-panel-head">
              <h2>Commitment cards</h2>
              <span>Clarity, Responsibility and Dignity</span>
            </div>
            <fieldset disabled={saving} className="adm-tp-fieldset">
              <div className="adm-tp-grid">
                {content.commitments.map((item, index) => <div key={item.key} className="adm-tp-subcard">
                  <h3>{String(index + 1).padStart(2, '0')} · {item.key.charAt(0).toUpperCase() + item.key.slice(1)}</h3>
                  <Field label="Card title" value={item.title} maxLength={100} onChange={value => change(next => { next.commitments[index].title = value; })} />
                  <Field label="Card description" value={item.description} multiline maxLength={1000} onChange={value => change(next => { next.commitments[index].description = value; })} />
                </div>)}
              </div>
            </fieldset>
          </section>

          <section className="adm-tp-panel">
            <div className="adm-tp-panel-head">
              <h2>Content sections ({content.sections.length})</h2>
              <button type="button" className="adm-tp-secondary" disabled={saving || content.sections.length >= 30} onClick={addSection}><Plus size={18} /> Add section</button>
            </div>
            <fieldset disabled={saving} className="adm-tp-fieldset">
              <p className="adm-tp-hint">Section numbers are generated automatically on the public page. {tokenHint}</p>
              {content.sections.length === 0 && <div className="adm-tp-empty">No content sections yet. Add a section to begin.</div>}
              {content.sections.map((section, index) => <section key={section.id} className="adm-tp-subcard">
                <div className="adm-tp-row">
                  <h3>Section {String(index + 1).padStart(2, '0')}</h3>
                  <div className="adm-tp-icon-actions">
                    <button type="button" className="adm-tp-icon-button" aria-label="Move section up" disabled={!index} onClick={() => moveSection(index, -1)}><ArrowUp size={18} /></button>
                    <button type="button" className="adm-tp-icon-button" aria-label="Move section down" disabled={index === content.sections.length - 1} onClick={() => moveSection(index, 1)}><ArrowDown size={18} /></button>
                    <button type="button" className="adm-tp-icon-button adm-tp-delete" aria-label="Remove section" onClick={() => removeSection(section.id)}><Trash2 size={18} /></button>
                  </div>
                </div>
                <Field label="Heading" value={section.heading} maxLength={180} onChange={value => change(next => { next.sections[index].heading = value; })} />
                <ParagraphsAndList section={section} onChange={update => change(next => update(next.sections[index]))} />
              </section>)}
            </fieldset>
          </section>

          <section className="adm-tp-panel">
            <div className="adm-tp-panel-head">
              <h2>Supporting documents ({content.documents?.length || 0})</h2>
              <button type="button" className="adm-tp-secondary" disabled={saving || (content.documents?.length || 0) >= 12} onClick={addDocument}><Plus size={18} /> Add document</button>
            </div>
            <fieldset disabled={saving} className="adm-tp-fieldset">
              <p className="adm-tp-hint">Only published documents appear on the public Transparency page. Unpublished documents and their PDFs are visible only to signed-in administrators. PDF only, up to 10 MB. Only upload documents the organisation has confirmed as available to share.</p>
              {(content.documents || []).length === 0 && <div className="adm-tp-empty">No supporting documents yet. The public document section stays hidden until a published document exists.</div>}
              {(content.documents || []).map((doc, index) => {
                const selectedFile = files[`document:${doc.id}`];
                return <section key={doc.id} className="adm-tp-subcard">
                  <div className="adm-tp-row">
                    <h3>Document {String(index + 1).padStart(2, '0')}{doc.title ? ` · ${doc.title}` : ''}</h3>
                    <div className="adm-tp-icon-actions">
                      <button type="button" className="adm-tp-icon-button" aria-label="Move document up" disabled={!index} onClick={() => moveDocument(index, -1)}><ArrowUp size={18} /></button>
                      <button type="button" className="adm-tp-icon-button" aria-label="Move document down" disabled={index === content.documents.length - 1} onClick={() => moveDocument(index, 1)}><ArrowDown size={18} /></button>
                      <button type="button" className="adm-tp-icon-button adm-tp-delete" aria-label="Remove document" onClick={() => removeDocument(doc)}><Trash2 size={18} /></button>
                    </div>
                  </div>
                  <div className="adm-tp-grid">
                    <Field label="Document title" value={doc.title} maxLength={150} onChange={value => change(next => { next.documents[index].title = value; })} />
                    <label className="adm-tp-field">
                      <span>Category</span>
                      <select value={doc.category} onChange={event => change(next => { next.documents[index].category = event.target.value; })}>
                        {Object.entries(documentCategoryLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                      </select>
                    </label>
                    <Field label="Year (optional)" value={doc.year} maxLength={4} required={false} onChange={value => change(next => { next.documents[index].year = value.replace(/[^\d]/g, '').slice(0, 4); })} hint="Four-digit year, for example 2026." />
                    <label className="adm-tp-check">
                      <input type="checkbox" checked={doc.published} onChange={event => change(next => { next.documents[index].published = event.target.checked; })} />
                      Show on the public page
                    </label>
                  </div>
                  <Field label="Document description" value={doc.description} multiline maxLength={1000} required={false} onChange={value => change(next => { next.documents[index].description = value; })} />
                  <div className="adm-tp-file">
                    <div>
                      <strong>PDF file</strong>
                      <p className="adm-tp-hint">
                        {selectedFile ? `Selected: ${selectedFile.name} (save to upload).` : doc.fileUrl ? 'A PDF is uploaded. Choose a file to replace it.' : 'No PDF uploaded yet.'}
                      </p>
                      {doc.fileUrl && !selectedFile && <a className="adm-tp-link" href={policyDocumentUrl(doc.fileUrl, true)} target="_blank" rel="noopener noreferrer"><FileText size={16} /> View current PDF</a>}
                    </div>
                    <div className="adm-tp-icon-actions">
                      <label className="adm-tp-secondary adm-tp-upload">
                        <Upload size={17} /> {doc.fileUrl ? 'Replace PDF' : 'Upload PDF'}
                        <input type="file" accept="application/pdf,.pdf" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; selectFile(doc.id, file); }} hidden />
                      </label>
                      {selectedFile && <button type="button" className="adm-tp-secondary" onClick={() => cancelFile(doc.id)}><X size={17} /> Cancel selection</button>}
                    </div>
                  </div>
                </section>;
              })}
            </fieldset>
          </section>

          <section className="adm-tp-panel">
            <div className="adm-tp-panel-head">
              <h2>Contact callout</h2>
              <span>Organization details come from Site Settings</span>
            </div>
            <fieldset disabled={saving} className="adm-tp-fieldset">
              <div className="adm-tp-grid">
                <Field label="Callout heading" value={content.cta.heading} maxLength={150} onChange={value => change(next => { next.cta.heading = value; })} />
                <Field label="Button text" value={content.cta.buttonText} maxLength={80} onChange={value => change(next => { next.cta.buttonText = value; })} />
              </div>
              <Field label="Callout description" value={content.cta.description} multiline maxLength={1000} hint={tokenHint} onChange={value => change(next => { next.cta.description = value; })} />
            </fieldset>
          </section>

          <div className="adm-tp-savebar">
            <div>
              {success && <p className="adm-tp-success" role="status">{success}</p>}
              {error && <p className="adm-tp-error" role="alert">{error}</p>}
              {!error && !success && <p>{dirty ? 'Unsaved changes. Save to publish them to the public page.' : record.hasUnpublishedChanges ? 'Saved draft differs from the public page. Review it and save to publish.' : 'No unsaved changes.'}</p>}
              {record.updatedAt && <span className="adm-tp-hint">Last saved: {new Date(record.updatedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })}</span>}
            </div>
            <div className="adm-tp-save-actions">
              <button type="button" className="adm-tp-secondary" disabled={!dirty || saving} onClick={() => {
                if (!window.confirm('Discard unsaved edits and reload the saved page?')) return;
                setRecord(null);
                setFiles({});
                setError('');
                setSuccess('');
                setAttempt(value => value + 1);
              }}>Discard changes</button>
              <button type="submit" className="adm-tp-primary" disabled={(!dirty && !record.hasUnpublishedChanges) || saving}><Save size={19} /> {saving ? 'Saving…' : 'Save changes'}</button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
