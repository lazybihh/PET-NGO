import { useAdminNavigationGuard } from './AdminLayout';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpRight, Image as ImageIcon, Plus, Save, Settings2, Trash2, Upload } from 'lucide-react';
import { adoptionImage, archiveAnimal, getAdminAdoption, getAdminAdoptionOptions, getAdminAnimals, getAdminAnimal, saveAdminAdoptionOptions, saveAnimal, updateAdoption } from '../../services/adoptionService';
import './Adoption.css';

const statusLabels = {
  available: 'Available',
  pending: 'Adoption pending',
  adopted: 'Adopted',
  draft: 'Draft',
  archived: 'Archived',
  sample: 'Example profiles'
};
const emptyAnimal = () => ({
  name: '',
  species: 'Dog',
  age: 'Young',
  gender: 'Male',
  breed: '',
  summary: '',
  description: '',
  careRequirements: '',
  health: {
    vaccination: '',
    sterilisation: '',
    deworming: '',
    medicalNeeds: ''
  },
  compatibility: { dogs: 'Not assessed', cats: 'Not assessed', children: 'Not assessed' },
  specialCare: 'not-assessed',
  customFields: {},
  images: [],
  published: false,
  featured: false
});
const animalKeys = Object.keys(emptyAnimal());
const pageKeys = ['banner', 'introduction', 'listing', 'process', 'faq', 'metadata', 'revision'];
const pageTabs = [
  ['banner', 'Banner'],
  ['introduction', 'Introduction'],
  ['listing', 'Listing'],
  ['process', 'Adoption process'],
  ['faq', 'FAQs'],
  ['metadata', 'SEO']
];
const labelFor = key => ({
  eyebrow: 'Section label',
  highlightedText: 'Highlighted text',
  ogImage: 'Social sharing image',
  medicalNeeds: 'Medical needs',
  careRequirements: 'Care requirements',
  summary: 'Short description',
  age: 'Age group'
})[key] || key.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase());

function Field({ label, value, onChange, options, multiline, required = false, maxLength = 180 }) {
  return (
    <label className="adm-adoption-field">
      <span>
        {label}
      </span>
      {options
        ? <select value={value ?? ''} onChange={e => onChange(e.target.value)} required={required}>
          {options.map(option => {
            const optionValue = typeof option === 'string' ? option : option.value;
            const optionLabel = typeof option === 'string' ? option : option.label;
            return <option key={optionValue} value={optionValue}>{optionLabel}</option>;
          })}
        </select>
        : multiline
          ? <textarea
            rows={4}
            value={value ?? ''}
            onChange={e => onChange(e.target.value)}
            maxLength={maxLength}
            required={required}
          />
          : <input
            value={value ?? ''}
            onChange={e => onChange(e.target.value)}
            maxLength={maxLength}
            required={required}
          />}
    </label>
  );
}

const optionFieldLabels = {
  dogs: 'Compatible with dogs',
  cats: 'Compatible with cats',
  children: 'Compatible with children',
  specialCare: 'Special care'
};
const meaningOptions = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
  { value: 'unknown', label: 'Not assessed' }
];

function ManageOptions({ optionSets, fieldDefinitions, revision, usage, fieldUsage, selectedDraftOptions, persistedDraftOptions, selectedDraftFields, persistedDraftFields, onSaved, onClose }) {
  const [sets, setSets] = useState(() => structuredClone(optionSets));
  const [fields, setFields] = useState(() => structuredClone(fieldDefinitions));
  const [selectedField, setSelectedField] = useState('dogs');
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState('dropdown');
  const [newOptionLabel, setNewOptionLabel] = useState('');
  const [newMeaning, setNewMeaning] = useState('yes');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [initial, setInitial] = useState(() => JSON.stringify({ optionSets, fieldDefinitions }));
  const dialog = useRef(null);
  const changed = JSON.stringify({ optionSets: sets, fieldDefinitions: fields }) !== initial;
  const customField = fields.find(item => item.id === selectedField);
  const isStandardField = Object.hasOwn(optionFieldLabels, selectedField);
  const entries = isStandardField ? sets[selectedField] : customField?.type === 'dropdown' ? customField.options : [];
  const fieldSelectorOptions = [
    ...Object.entries(optionFieldLabels).map(([id, label]) => ({ id, label })),
    ...fields.map(item => ({ id: item.id, label: item.label, type: item.type })),
  ];

  function close() {
    if (!changed || window.confirm('Discard unsaved field and option changes?')) onClose();
  }

  useEffect(() => {
    dialog.current?.querySelector('select')?.focus();
    function dismiss(event) {
      if (event.key === 'Escape' && !busy && (!changed || window.confirm('Discard unsaved field and option changes?'))) onClose();
    }
    window.addEventListener('keydown', dismiss);
    return () => window.removeEventListener('keydown', dismiss);
  }, [busy, changed, onClose]);

  function patchOption(id, values) {
    if (isStandardField) {
      setSets(old => ({ ...old, [selectedField]: old[selectedField].map(item => item.id === id ? { ...item, ...values } : item) }));
    } else {
      setFields(old => old.map(item => item.id === selectedField
        ? { ...item, options: item.options.map(option => option.id === id ? { ...option, ...values } : option) }
        : item));
    }
    setError('');
    setNotice('');
  }
  function moveOption(index, delta) {
    const next = [...entries];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    if (isStandardField) setSets(old => ({ ...old, [selectedField]: next }));
    else setFields(old => old.map(item => item.id === selectedField ? { ...item, options: next } : item));
    setError('');
    setNotice('');
  }
  function addOption() {
    const label = newOptionLabel.trim();
    if (!label || label.length > 100) {
      setError('Enter an option label between 1 and 100 characters.');
      return;
    }
    if (entries.some(item => item.label.trim().toLocaleLowerCase('en-IN') === label.toLocaleLowerCase('en-IN'))) {
      setError('Each option needs a unique label.');
      return;
    }
    if (entries.length >= 30) {
      setError('Each field can have up to 30 options.');
      return;
    }
    const option = { id: crypto.randomUUID(), label, active: true };
    if (isStandardField) {
      setSets(old => ({ ...old, [selectedField]: [...old[selectedField], { ...option, meaning: newMeaning, standard: false }] }));
    } else {
      setFields(old => old.map(item => item.id === selectedField ? { ...item, options: [...item.options, option] } : item));
    }
    setNewOptionLabel('');
    setError('');
    setNotice('');
  }
  function removeOption(item) {
    if (item.standard || usage?.[selectedField]?.[item.id] || selectedDraftOptions[selectedField] === item.id) return;
    if (!window.confirm(`Permanently delete "${item.label}"? This cannot be undone.`)) return;
    if (isStandardField) setSets(old => ({ ...old, [selectedField]: old[selectedField].filter(option => option.id !== item.id) }));
    else setFields(old => old.map(item => item.id === selectedField ? { ...item, options: item.options.filter(option => option.id !== item.id) } : item));
    setError('');
    setNotice('');
  }
  function patchField(id, values) {
    setFields(old => old.map(item => item.id === id ? { ...item, ...values } : item));
    setError('');
    setNotice('');
  }
  function moveField(index, delta) {
    const next = [...fields];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    setFields(next);
  }
  function addField() {
    const label = newFieldLabel.trim();
    if (!label || label.length > 100) {
      setError('Enter a field label between 1 and 100 characters.');
      return;
    }
    const normalized = label.toLocaleLowerCase('en-IN');
    if (fields.some(item => item.label.toLocaleLowerCase('en-IN') === normalized)
      || Object.values(optionFieldLabels).some(item => item.toLocaleLowerCase('en-IN') === normalized)
      || ['Vaccination', 'Sterilisation', 'Deworming', 'Medical needs', 'Care requirements'].some(item => item.toLocaleLowerCase('en-IN') === normalized)) {
      setError('Field labels must be unique and cannot replace predefined fields.');
      return;
    }
    if (fields.length >= 20) {
      setError('You can add up to 20 custom fields.');
      return;
    }
    const field = { id: crypto.randomUUID(), label, type: newFieldType, active: true, options: [] };
    setFields(old => [...old, field]);
    setSelectedField(field.type === 'dropdown' ? field.id : selectedField);
    setNewFieldLabel('');
    setError('');
    setNotice('');
  }
  function removeField(field) {
    if (fieldUsage?.[field.id] || selectedDraftFields[field.id]) return;
    if (!window.confirm(`Permanently delete the "${field.label}" field? This cannot be undone.`)) return;
    setFields(old => old.filter(item => item.id !== field.id));
    if (selectedField === field.id) setSelectedField('dogs');
  }
  async function save() {
    if (!changed || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const saved = await saveAdminAdoptionOptions({ optionSets: sets, fieldDefinitions: fields, revision });
      setInitial(JSON.stringify({ optionSets: saved.optionSets, fieldDefinitions: saved.fieldDefinitions }));
      setSets(structuredClone(saved.optionSets));
      setFields(structuredClone(saved.fieldDefinitions));
      setNotice('Fields and options saved. Animal profiles are up to date.');
      onSaved(saved);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <div
    className="adm-adoption-modal-backdrop"
    onMouseDown={event => {
      if (event.target === event.currentTarget && !busy) close();
    }}
  >
    <section
      ref={dialog}
      className="adm-adoption-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="adm-adoption-options-title"
      onKeyDown={event => {
        if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) event.preventDefault();
        if (event.key !== 'Tab') return;
        const focusable = [...dialog.current.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled)')];
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
    >
      <header className="adm-adoption-modal-head">
        <div>
          <h2 id="adm-adoption-options-title">Manage Fields &amp; Options</h2>
          <p>Changes apply to animal profiles. Existing saved values stay linked by their stable IDs.</p>
        </div>
        <button type="button" onClick={close} disabled={busy} aria-label="Close field and option manager">×</button>
      </header>
      {error && <p className="adm-adoption-error" role="alert">{error}</p>}
      {notice && <p className="adm-adoption-success" role="status">{notice}</p>}
      <section className="adm-adoption-field-management" aria-label="Custom fields">
        <h3>Custom fields</h3>
        {fields.map((field, index) => {
          const used = fieldUsage?.[field.id] || 0;
          const draftValue = selectedDraftFields[field.id];
          const persistedValue = persistedDraftFields[field.id];
          return <div className="adm-adoption-field-row" key={field.id}>
            <label className="adm-adoption-field">
              Field label
              <input value={field.label} maxLength={100} onChange={event => patchField(field.id, { label: event.target.value })} />
            </label>
            <label className="adm-adoption-field">
              Type
              <select value={field.type} disabled={used > 0 || Boolean(draftValue)} onChange={event => patchField(field.id, { type: event.target.value, options: [] })}>
                <option value="dropdown">Dropdown</option>
                <option value="shortText">Short text</option>
                <option value="longText">Long text</option>
              </select>
            </label>
            <div className="adm-adoption-option-actions">
              <button type="button" disabled={index === 0} onClick={() => moveField(index, -1)} aria-label={`Move ${field.label} earlier`}><ArrowUp size={17} /></button>
              <button type="button" disabled={index === fields.length - 1} onClick={() => moveField(index, 1)} aria-label={`Move ${field.label} later`}><ArrowDown size={17} /></button>
              <button
                type="button"
                aria-pressed={field.active}
                disabled={field.active && Boolean(draftValue) && !persistedValue}
                onClick={() => patchField(field.id, { active: !field.active })}
              >{field.active ? 'Deactivate' : 'Activate'}</button>
              <button type="button" disabled={used > 0 || Boolean(draftValue)} onClick={() => removeField(field)} aria-label={`Delete ${field.label}`}><Trash2 size={17} /></button>
            </div>
            <span className="adm-adoption-option-meta">
              {used ? `Used by ${used} profile${used === 1 ? '' : 's'}` : 'Custom field'}
              {!field.active && ' · Inactive'}
            </span>
          </div>;
        })}
        <div className="adm-adoption-field-add">
          <label className="adm-adoption-field">
            New field
            <input value={newFieldLabel} maxLength={100} placeholder="Enter a field label" onChange={event => setNewFieldLabel(event.target.value)} />
          </label>
          <label className="adm-adoption-field">
            Type
            <select value={newFieldType} onChange={event => setNewFieldType(event.target.value)}>
              <option value="dropdown">Dropdown</option>
              <option value="shortText">Short text</option>
              <option value="longText">Long text</option>
            </select>
          </label>
          <button type="button" onClick={addField} disabled={fields.length >= 20}><Plus size={18} />Add Field</button>
        </div>
      </section>
      <label className="adm-adoption-field">
        Dropdown field options
        <select value={selectedField} onChange={event => setSelectedField(event.target.value)}>
          {fieldSelectorOptions.map(field => <option key={field.id} value={field.id} disabled={field.type && field.type !== 'dropdown'}>{field.label}</option>)}
        </select>
      </label>
      {(!isStandardField && customField?.type !== 'dropdown') && <p className="adm-adoption-option-note">Only dropdown fields have options to manage.</p>}
      {entries.length > 0 && <div className="adm-adoption-option-list">
        {entries.map((item, index) => {
          const referenced = usage?.[selectedField]?.[item.id] || 0;
          const draftUsed = selectedDraftOptions[selectedField] === item.id;
          return <div className="adm-adoption-option-row" key={item.id}>
            <label className="adm-adoption-field">
              Option label
              <input value={item.label} maxLength={100} onChange={event => patchOption(item.id, { label: event.target.value })} />
            </label>
            {isStandardField && <label className="adm-adoption-field">
              Meaning
              <select value={item.meaning} disabled={item.standard || referenced > 0} onChange={event => patchOption(item.id, { meaning: event.target.value })}>
                {meaningOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>}
            <div className="adm-adoption-option-actions">
              <button type="button" disabled={index === 0} onClick={() => moveOption(index, -1)} aria-label={`Move ${item.label} earlier`}><ArrowUp size={17} /></button>
              <button type="button" disabled={index === entries.length - 1} onClick={() => moveOption(index, 1)} aria-label={`Move ${item.label} later`}><ArrowDown size={17} /></button>
              <button
                type="button"
                aria-pressed={item.active}
                disabled={item.active && draftUsed && persistedDraftOptions[selectedField] !== item.id}
                onClick={() => patchOption(item.id, { active: !item.active })}
              >{item.active ? 'Deactivate' : 'Activate'}</button>
              <button type="button" disabled={item.standard || referenced > 0 || draftUsed} onClick={() => removeOption(item)} aria-label={`Delete ${item.label}`}><Trash2 size={17} /></button>
            </div>
            <span className="adm-adoption-option-meta">
              {item.standard ? 'Standard option' : referenced ? `Used by ${referenced} profile${referenced === 1 ? '' : 's'}` : 'Custom option'}
              {!item.active && ' · Inactive'}
            </span>
          </div>;
        })}
      </div>
      }
      {(isStandardField || customField?.type === 'dropdown') && <div className="adm-adoption-option-add">
        <label className="adm-adoption-field">
          New option
          <input
            value={newOptionLabel}
            maxLength={100}
            placeholder="Enter an option label"
            onChange={event => setNewOptionLabel(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }}
          />
        </label>
        {isStandardField && <label className="adm-adoption-field">
          Meaning
          <select value={newMeaning} onChange={event => setNewMeaning(event.target.value)}>
            {meaningOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>}
        <button type="button" onClick={addOption} disabled={entries.length >= 30}><Plus size={18} />Add Option</button>
      </div>}
      <footer className="adm-adoption-modal-foot">
        <span>Standard fields keep all three compatibility meanings active.</span>
        <div className="adm-adoption-actions">
          <button type="button" onClick={close} disabled={busy}>Cancel</button>
          <button type="button" className="adm-adoption-primary" onClick={save} disabled={!changed || busy}><Save size={18} />{busy ? 'Saving…' : 'Save Changes'}</button>
        </div>
      </footer>
    </section>
  </div>;
}

function Photograph({ label, url, file, onSelect, onRemove }) {
  const [preview, setPreview] = useState('');
  const [failed, setFailed] = useState('');
  const [error, setError] = useState('');
  const input = useRef(null);
  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  const source = file ? preview : adoptionImage(url, true);
  function select(e) {
    const chosen = e.target.files?.[0];
    e.target.value = '';
    if (!chosen) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(chosen.type) || chosen.size > 5 * 1024 * 1024) {
      setError('Choose a JPEG, PNG or WebP photograph up to 5 MB.');
      return;
    }
    setError('');
    onSelect(chosen);
  }
  return (
    <div className="adm-adoption-photo">
      <strong>
        {label}
      </strong>
      <div className="adm-adoption-image">
        {source && source !== failed
          ? <img src={source} alt={label} onError={() => setFailed(source)} />
          : <ImageIcon size={36} aria-hidden="true" />}
      </div>
      <div className="adm-adoption-actions">
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={select}
          hidden
        />
        <button type="button" onClick={() => input.current?.click()}>
          <Upload size={18} />
          {source ? 'Replace' : 'Upload'}
        </button>
        {onRemove && <button type="button" onClick={onRemove}><Trash2 size={18} />Remove</button>}
      </div>
      {error && <p role="alert" className="adm-adoption-error">
        {error}
      </p>}
    </div>
  );
}

function SaveBar({ dirty, busy, onDiscard, onSave }) {
  return (
    <div className="adm-adoption-savebar">
      <span>
        {dirty ? 'Unsaved changes' : 'All changes saved'}
      </span>
      <div className="adm-adoption-actions">
        <button type="button" disabled={busy || !dirty} onClick={onDiscard}>Discard</button>
        <button
          type="submit"
          className="adm-adoption-primary"
          disabled={busy || !dirty}
          onClick={onSave}
        >
          <Save size={18} />
          {busy ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </div>
  );
}

function useUnsaved(dirty, busy) {
  useAdminNavigationGuard(dirty, busy);
  useEffect(() => {
    if (!dirty) return;
    function warn(e) {
      e.preventDefault();
      e.returnValue = '';
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
}

function AnimalEditor({ initial, optionState, onOptionsSaved, onClose, onSaved }) {
  const [draft, setDraft] = useState(() => ({ ...emptyAnimal(), ...initial }));
  const [photos, setPhotos] = useState(() => (initial.images || []).map(url => ({ key: crypto.randomUUID(), url, file: null })));
  const [tab, setTab] = useState('profile');
  const [manageOptions, setManageOptions] = useState(false);
  const [dirty, setDirty] = useState(!initial.id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const manageButton = useRef(null);
  useUnsaved(dirty, busy);
  function change(key, value) {
    setDraft(old => ({ ...old, [key]: value }));
    setDirty(true);
  }
  function updatePhotos(next) {
    setPhotos(next);
    setDirty(true);
  }
  function move(i, delta) {
    const next = [...photos];
    [next[i], next[i + delta]] = [next[i + delta], next[i]];
    updatePhotos(next);
  }
  function close() {
    if (!dirty || window.confirm('Discard unsaved changes?')) onClose();
  }
  function closeOptions() {
    setManageOptions(false);
    requestAnimationFrame(() => manageButton.current?.focus());
  }
  async function submit(e) {
    e?.preventDefault();
    if (lock.current) return;
    if (!draft.name.trim()) {
      setError('Enter the animal name.');
      setTab('profile');
      return;
    }
    if (photos.some(photo => !photo.url && !photo.file)) {
      setError('Upload a photograph or remove the empty slot.');
      setTab('photos');
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const body = Object.fromEntries(animalKeys.map(key => [key, draft[key]]));
      body.images = photos.map(photo => photo.url || '');
      if (initial.id) body.revision = initial.revision;
      const files = Object.fromEntries(photos.map((photo, i) => [`photo${i}`, photo.file]).filter(([, file]) => file));
      await saveAnimal(initial.id, body, files);
      setDirty(false);
      onSaved();
    } catch (err) {
      setError(err.message);
    }
    finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <form className="adm-adoption-editor" onSubmit={submit}>
      <div className="adm-adoption-heading">
        <div>
          <h2>
            {initial.id ? `Edit ${initial.name}` : 'Add animal'}
          </h2>
          <p>{initial.sample ? 'Example profile — not eligible for live applications.' : 'Manage the profile, care information and publication.'}</p>
        </div>
        <button type="button" onClick={close} disabled={busy}>Back to profiles</button>
      </div>
      <div className="adm-adoption-tabs" aria-label="Animal editor sections">
        {[
          ['profile', 'Profile'],
          ['care', 'Health & care'],
          ['photos', 'Photographs'],
          ['publish', 'Publication']
        ].map(([key, title]) => <button
          type="button"
          key={key}
          aria-pressed={tab === key}
          onClick={() => setTab(key)}
        >
          {title}
        </button>)}
      </div>
      {error && <p className="adm-adoption-error" role="alert">
        {error}
      </p>}
      <fieldset disabled={busy} className="adm-adoption-panel">
        {tab === 'profile' && <>
          <h3>Animal information</h3>
          <div className="adm-adoption-grid">
            <Field
              label="Name"
              value={draft.name}
              onChange={v => change('name', v)}
              maxLength={100}
              required
            />
            <Field
              label="Species"
              value={draft.species}
              onChange={v => change('species', v)}
              options={['Dog', 'Cat']}
            />
            <Field
              label="Age group"
              value={draft.age}
              onChange={v => change('age', v)}
              options={['Young', 'Adult', 'Senior']}
            />
            <Field
              label="Gender"
              value={draft.gender}
              onChange={v => change('gender', v)}
              options={['Male', 'Female']}
            />
            <Field
              label="Breed"
              value={draft.breed}
              onChange={v => change('breed', v)}
              maxLength={120}
            />
          </div>
          <Field
            label="Short description"
            value={draft.summary}
            onChange={v => change('summary', v)}
            multiline
            maxLength={300}
          />
          <Field
            label="Background and personality"
            value={draft.description}
            onChange={v => change('description', v)}
            multiline
            maxLength={6000}
          />
        </>}
        {tab === 'care' && <>
          <div className="adm-adoption-heading adm-adoption-care-heading">
            <h3>Health and compatibility</h3>
            <button type="button" ref={manageButton} onClick={() => setManageOptions(true)}><Settings2 size={17} />Manage Fields &amp; Options</button>
          </div>
          <div className="adm-adoption-grid">
            {Object.keys(emptyAnimal().health).map(key => <Field
              key={key}
              label={labelFor(key)}
              value={draft.health?.[key]}
              onChange={v => change('health', { ...draft.health, [key]: v })}
              maxLength={key === 'medicalNeeds' ? 1500 : 250}
            />)}
            {Object.keys(emptyAnimal().compatibility).map(key => <Field
              key={key}
              label={`Compatible with ${key}`}
              value={draft.compatibility?.[key] || 'not-assessed'}
              onChange={v => change('compatibility', { ...draft.compatibility, [key]: v })}
              options={(optionState.optionSets[key] || []).filter(option => option.active || option.id === draft.compatibility?.[key]).map(option => ({
                value: option.id,
                label: `${option.label}${option.active ? '' : ' (inactive)'}`,
              }))}
            />)}
            <Field
              label="Special care"
              value={draft.specialCare || 'not-assessed'}
              options={(optionState.optionSets.specialCare || []).filter(option => option.active || option.id === draft.specialCare).map(option => ({
                value: option.id,
                label: `${option.label}${option.active ? '' : ' (inactive)'}`,
              }))}
              onChange={v => change('specialCare', v)}
            />
          </div>
          <Field
            label="Care requirements"
            value={draft.careRequirements}
            onChange={v => change('careRequirements', v)}
            multiline
            maxLength={3000}
          />
          {optionState.fieldDefinitions.map(field => {
            const value = draft.customFields?.[field.id] || '';
            if (!field.active && !value) return null;
            const fieldLabel = `${field.label}${field.active ? '' : ' (inactive)'}`;
            const fieldValueOptions = field.type === 'dropdown'
              ? [
                { value: '', label: 'Not provided' },
                ...field.options.filter(option => option.active || option.id === value).map(option => ({
                  value: option.id,
                  label: `${option.label}${option.active ? '' : ' (inactive)'}`,
                })),
              ]
              : undefined;
            return <Field
              key={field.id}
              label={fieldLabel}
              value={value}
              options={fieldValueOptions}
              multiline={field.type === 'longText'}
              maxLength={field.type === 'shortText' ? 250 : 3000}
              onChange={next => change('customFields', { ...draft.customFields, [field.id]: next })}
            />;
          })}
        </>}
        {tab === 'photos' && <>
          <div className="adm-adoption-heading">
            <h3>Animal photographs ({photos.length}/5)</h3>
            <button
              type="button"
              disabled={photos.length >= 5}
              onClick={() => updatePhotos([
                ...photos,
                { key: crypto.randomUUID(), url: '', file: null }
              ])}
            ><Plus size={18} />Add photograph</button>
          </div>
          <p>The first photograph is the cover image. Reorder photographs to change the gallery.</p>
          <div className="adm-adoption-grid">
            {photos.map((photo, i) => <div className="adm-adoption-photo-card" key={photo.key}>
              <Photograph
                label={i === 0 ? 'Cover photograph' : `Photograph ${i + 1}`}
                url={photo.url}
                file={photo.file}
                onSelect={file => updatePhotos(photos.map((p, index) => index === i ? { ...p, file } : p))}
                onRemove={() => updatePhotos(photos.filter((_, index) => index !== i))}
              />
              <div className="adm-adoption-actions">
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={17} />Earlier</button>
                <button type="button" disabled={i === photos.length - 1} onClick={() => move(i, 1)}><ArrowDown size={17} />Later</button>
              </div>
            </div>)}
          </div>
        </>}
        {tab === 'publish' && <>
          <h3>Publication and availability</h3>
          <p>Adoption status: <strong>
            {initial.sample ? 'Example profile' : statusLabels[initial.status || 'available']}
          </strong>. Manage adoption decisions through Adoption Applications.</p>
          <label className="adm-adoption-check"><input type="checkbox" checked={draft.published} onChange={e => change('published', e.target.checked)} />Publish verified animal profile</label>
          <label className="adm-adoption-check"><input
            type="checkbox"
            checked={draft.featured && draft.published}
            disabled={!draft.published || initial.status === 'adopted'}
            onChange={e => change('featured', e.target.checked)}
          />Feature on the homepage</label>
          <p>Confirm all profile information and photographs before publishing. Unknown medical or compatibility details can remain unassessed.</p>
        </>}
      </fieldset>
      <SaveBar dirty={dirty} busy={busy} onDiscard={close} />
      {manageOptions && <ManageOptions
        optionSets={optionState.optionSets}
        fieldDefinitions={optionState.fieldDefinitions}
        revision={optionState.revision}
        usage={optionState.usage}
        fieldUsage={optionState.fieldUsage}
        selectedDraftOptions={{
          dogs: draft.compatibility?.dogs,
          cats: draft.compatibility?.cats,
          children: draft.compatibility?.children,
          specialCare: draft.specialCare,
        }}
        persistedDraftOptions={{
          dogs: initial.compatibility?.dogs,
          cats: initial.compatibility?.cats,
          children: initial.compatibility?.children,
          specialCare: initial.specialCare,
        }}
        selectedDraftFields={draft.customFields || {}}
        persistedDraftFields={initial.customFields || {}}
        onSaved={onOptionsSaved}
        onClose={closeOptions}
      />}
    </form>
  );
}

function PageEditor({ onDirty }) {
  const [data, setData] = useState(null);
  const [original, setOriginal] = useState(null);
  const [files, setFiles] = useState({});
  const [tab, setTab] = useState('banner');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);
  const dirty = JSON.stringify(data) !== JSON.stringify(original) || Object.values(files).some(Boolean);
  useUnsaved(dirty, busy);
  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    getAdminAdoption(controller.signal).then(value => {
      if (!controller.signal.aborted) {
        setData(value);
        setOriginal(value);
        setFiles({});
      }
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, [retry]);
  function change(key, value) {
    setData(old => ({ ...old, [tab]: { ...old[tab], [key]: value } }));
    setNotice('');
  }
  function discard() {
    setData(original);
    setFiles({});
    setNotice('');
    setError('');
  }
  async function submit(e) {
    e.preventDefault();
    if (busy || !dirty) return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const saved = await updateAdoption(Object.fromEntries(pageKeys.map(key => [key, data[key]])), files);
      setData(saved);
      setOriginal(saved);
      setFiles({});
      setNotice('Adoption page saved.');
    } catch (err) {
      setError(err.message);
    }
    finally {
      setBusy(false);
    }
  }
  if (!data) return (
    <div className="adm-adoption-panel">
      {error
        ? <>
          <p role="alert">
            {error}
          </p>
          <button onClick={() => setRetry(n => n + 1)}>Try again</button>
        </>
        : <p role="status">Loading page content…</p>}
    </div>
  );
  const section = data[tab];
  function field(key, maxLength, multiline = false) {
    return <Field
      key={key}
      label={labelFor(key)}
      value={section[key]}
      onChange={v => change(key, v)}
      maxLength={maxLength}
      multiline={multiline}
      required={key !== 'highlightedText'}
    />;
  }
  function image(key, slot) {
    return <Photograph
      label={labelFor(key)}
      url={section[key]}
      file={files[slot]}
      onSelect={file => setFiles(old => ({ ...old, [slot]: file }))}
      onRemove={key === 'ogImage'
        ? () => {
          change(key, '');
          setFiles(old => ({ ...old, [slot]: null }));
        }
        : undefined}
    />;
  }
  return (
    <form className="adm-adoption-editor" onSubmit={submit}>
      <div className="adm-adoption-tabs">
        {pageTabs.map(([key, title]) => <button
          type="button"
          key={key}
          aria-pressed={tab === key}
          onClick={() => setTab(key)}
        >
          {title}
        </button>)}
      </div>
      {error && <p className="adm-adoption-error" role="alert">
        {error}
      </p>}
      {notice && <p className="adm-adoption-success" role="status">
        {notice}
      </p>}
      <fieldset disabled={busy} className="adm-adoption-panel">
        <h3>
          {pageTabs.find(([key]) => key === tab)?.[1]}
        </h3>
        {tab === 'banner' && <>
          {image('image', 'banner')}
          {field('alt', 250)}
        </>}
        {['introduction', 'listing', 'process', 'faq'].includes(tab) && <div className="adm-adoption-grid">
          {field('eyebrow', 180)}
          {field('heading', 180)}
        </div>}
        {tab === 'introduction' && <>
          {field('highlightedText', 180)}
          {field('description', 3000, true)}
        </>}
        {tab === 'process' && <>
          {section.steps.map((step, i) => <div className="adm-adoption-item" key={i}>
            <h4>Step {i + 1}</h4>
            {['title', 'description'].map(key => <Field
              key={key}
              label={labelFor(key)}
              value={step[key]}
              maxLength={key === 'title' ? 180 : 3000}
              multiline={key === 'description'}
              required
              onChange={v => change('steps', section.steps.map((item, index) => index === i ? { ...item, [key]: v } : item))}
            />)}
          </div>)}
          {field('note', 3000, true)}
        </>}
        {tab === 'faq' && <>
          <button
            type="button"
            disabled={section.items.length >= 30}
            onClick={() => change('items', [
              ...section.items,
              { question: '', answer: '' }
            ])}
          ><Plus size={18} />Add FAQ</button>
          {section.items.map((item, i) => <div className="adm-adoption-item" key={i}>
            <Field
              label="Question"
              value={item.question}
              required
              maxLength={250}
              onChange={v => change('items', section.items.map((row, index) => index === i ? { ...row, question: v } : row))}
            />
            <Field
              label="Answer"
              value={item.answer}
              required
              multiline
              maxLength={3000}
              onChange={v => change('items', section.items.map((row, index) => index === i ? { ...row, answer: v } : row))}
            />
            <div className="adm-adoption-actions">
              {[-1, 1].map(delta => <button
                type="button"
                key={delta}
                disabled={i + delta < 0 || i + delta >= section.items.length}
                onClick={() => {
                  const next = [...section.items];
                  [next[i], next[i + delta]] = [next[i + delta], next[i]];
                  change('items', next);
                }}
              >
                {delta === -1 ? <ArrowUp size={18} /> : <ArrowDown size={18} />}
                {delta === -1 ? 'Earlier' : 'Later'}
              </button>)}
              <button type="button" onClick={() => change('items', section.items.filter((_, index) => index !== i))}><Trash2 size={18} />Remove</button>
            </div>
          </div>)}
        </>}
        {tab === 'metadata' && <>
          {field('title', 120)}
          {field('description', 320, true)}
          {image('ogImage', 'ogImage')}
        </>}
      </fieldset>
      <SaveBar dirty={dirty} busy={busy} onDiscard={discard} />
    </form>
  );
}

export default function Adoption() {
  const location = useLocation();
  const requestedRecord = useRef(location.state?.editRecordId || null);
  const [tab, setTab] = useState('animals');
  const [pageDirty, setPageDirty] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [editor, setEditor] = useState(null);
  const [optionState, setOptionState] = useState(null);
  const [optionError, setOptionError] = useState('');
  const [optionRetry, setOptionRetry] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    getAdminAdoptionOptions(controller.signal).then(value => {
      if (!controller.signal.aborted) {
        setOptionState(value);
        setOptionError('');
      }
    }).catch(err => {
      if (!controller.signal.aborted) setOptionError(err.message);
    });
    return () => controller.abort();
  }, [optionRetry]);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setData(null);
    getAdminAnimals({ q: query, status, page }, controller.signal).then(value => {
      if (!controller.signal.aborted) setData(value);
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, [query, status, page, refresh]);
  useEffect(() => {
    if (!requestedRecord.current) return;
    const controller = new AbortController();
    setBusy(true);
    getAdminAnimal(requestedRecord.current, controller.signal).then(record => {
      if (!controller.signal.aborted) {
        requestedRecord.current = null;
        setEditor(record);
      }
    }).catch(error => {
      if (!controller.signal.aborted) {
        requestedRecord.current = null;
        setError(error.message);
      }
    }).finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, []);
  function changeTab(next) {
    if (editor || (pageDirty && !window.confirm('Discard unsaved page changes?'))) return;
    setTab(next);
  }
  async function edit(id) {
    if (!optionState) {
      setOptionError('Health and compatibility options are still loading. Try again shortly.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      setEditor(await getAdminAnimal(id));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function archive(animal) {
    if (!window.confirm(`Archive ${animal.name}? Existing application records will be retained.`)) return;
    setBusy(true);
    setError('');
    try {
      await archiveAnimal(animal.id, animal.revision);
      setNotice('Animal archived.');
      setRefresh(n => n + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="adm-adoption-page">
      <header className="adm-adoption-heading">
        <div>
          <span className="adm-adoption-eyebrow">Adoption / Management</span>
          <h1>Animal Profiles</h1>
          <p>Manage adoption listings and page content.</p>
        </div>
        <div className="adm-adoption-actions">
          <Link to="/adoption" target="_blank" rel="noopener noreferrer">View website <ArrowUpRight size={18} /></Link>
          {tab === 'animals' && !editor && <button
            className="adm-adoption-primary"
            type="button"
            disabled={busy || !optionState}
            onClick={() => setEditor(emptyAnimal())}
          ><Plus size={20} />Add animal</button>}
        </div>
      </header>
      {optionError && <p className="adm-adoption-error" role="alert">
        {optionError}
        <button type="button" onClick={() => setOptionRetry(value => value + 1)}>Retry options</button>
      </p>}
      {!editor && <div className="adm-adoption-tabs">
        <button aria-pressed={tab === 'animals'} onClick={() => changeTab('animals')}>Animal Profiles</button>
        <button aria-pressed={tab === 'content'} onClick={() => changeTab('content')}>Page Content</button>
      </div>}
      {tab === 'content'
        ? <PageEditor onDirty={setPageDirty} />
        : editor
          ? optionState
            ? <AnimalEditor
            key={editor.id || 'new'}
            initial={editor}
            optionState={optionState}
            onOptionsSaved={setOptionState}
            onClose={() => setEditor(null)}
            onSaved={() => {
              setEditor(null);
              setNotice('Animal profile saved.');
              setRefresh(n => n + 1);
            }}
          />
            : <div className="adm-adoption-panel" role="status">Loading Health &amp; Care options…</div>
          : <>
            {error && <p className="adm-adoption-error" role="alert">
              {error}
              <button onClick={() => setRefresh(n => n + 1)}>Retry</button>
            </p>}
            {notice && <p className="adm-adoption-success" role="status">
              {notice}
            </p>}
            <div className="adm-adoption-stats">
              {['available', 'pending', 'adopted', 'sample'].map(key => <div key={key}>
                <span>
                  {statusLabels[key]}
                </span>
                <strong>
                  {data ? data.counts[key] || 0 : '—'}
                </strong>
              </div>)}
            </div>
            <section className="adm-adoption-panel">
              <div className="adm-adoption-grid">
                <Field label="Search by name" value={query} onChange={v => {
                  setQuery(v);
                  setPage(1);
                }} />
                <label className="adm-adoption-field">Status<select value={status} onChange={e => {
                  setStatus(e.target.value);
                  setPage(1);
                }}>
                  <option value="">All active profiles</option>
                  {Object.entries(statusLabels).map(([key, title]) => <option key={key} value={key}>
                    {title}
                  </option>)}
                </select></label>
              </div>
              {!data
                ? <p role="status">
                  {error ? 'Unable to load profiles.' : 'Loading animals…'}
                </p>
                : !data.items.length
                  ? <p>No animal profiles match these filters.</p>
                  : <div className="adm-adoption-table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Animal</th>
                          <th>Availability</th>
                          <th>Publication</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.items.map(animal => <tr key={animal.id}>
                          <td>
                            <div className="adm-adoption-animal">
                              {animal.images[0]
                                ? <img src={adoptionImage(animal.images[0], true)} alt="" />
                                : <ImageIcon size={30} />}
                              <div>
                                <strong>
                                  {animal.name}
                                </strong>
                                <p>{animal.species} · {animal.age} · {animal.gender}</p>
                              </div>
                            </div>
                          </td>
                          <td>
                            {animal.sample ? 'Example profile' : statusLabels[animal.status]}
                          </td>
                          <td>
                            {animal.archived ? 'Archived' : animal.published ? 'Published' : 'Draft'}
                            {animal.featured && ' · Featured'}
                          </td>
                          <td>
                            <div className="adm-adoption-actions">
                              {!animal.archived && <>
                                <button disabled={busy} onClick={() => edit(animal.id)}>Edit</button>
                                <button disabled={busy} onClick={() => archive(animal)}>Archive</button>
                              </>}
                              {!animal.sample && <Link to={`/admin/adoption/applications?animal=${animal.id}`}>Applications</Link>}
                            </div>
                          </td>
                        </tr>)}
                      </tbody>
                    </table>
                  </div>}
              {data && <div className="adm-adoption-pagination">
                <button disabled={page <= 1} onClick={() => setPage(n => n - 1)}>Previous</button>
                <span>Page {page} · {data.total} profiles</span>
                <button disabled={page * data.limit >= data.total} onClick={() => setPage(n => n + 1)}>Next</button>
              </div>}
            </section>
          </>}
    </div>
  );
}
