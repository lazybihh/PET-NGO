import { useSettings, contactDetails } from '../services/settingsService';
import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Phone, ShieldCheck } from 'lucide-react';
import './ReportAnimal.css';
export default function ReportAnimal() {
  const { settings } = useSettings();
  const contact = contactDetails(settings.contact);
  const [notice, setNotice] = useState(false);
  const [animal, setAnimal] = useState('');
  const [loading, setLoading] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [photoError, setPhotoError] = useState('');
  const uploadRef = useRef(null);
  const readVersion = useRef(0);
  useEffect(() => () => {
    readVersion.current++;
  }, []);
  function removePhoto() {
    readVersion.current++;
    setLoading(false);
    setPhoto(null);
    setPhotoError('');
    setNotice(false);
    if (uploadRef.current) uploadRef.current.value = '';
  }
  function handlePhoto(event) {
    const file = event.target.files?.[0];
    const version = ++readVersion.current;
    setPhoto(null);
    setPhotoError('');
    setNotice(false);
    setLoading(Boolean(file));
    if (!file) return;
    const fail = () => {
      if (version !== readVersion.current) return;
      setLoading(false);
      setPhotoError('Choose a readable JPG or PNG up to 5 MB.');
      if (uploadRef.current) uploadRef.current.value = '';
    };
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      fail();
      return;
    }
    const reader = new FileReader();
    reader.onerror = fail;
    reader.onload = () => {
      const img = new Image();
      img.onerror = fail;
      img.onload = () => {
        if (version === readVersion.current) {
          setLoading(false);
          setPhoto({
            name: file.name,
            src: reader.result
          });
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }
  function handleSubmit(e) {
    e.preventDefault();
    const phone = e.currentTarget.querySelector('input[type="tel"]');
    if (!/^[6-9]\d{9}$/.test(phone.value.replace(/\s/g, "").replace(/^\+91/, ""))) {
      phone.setCustomValidity("Enter a valid Indian mobile number: 10 digits starting with 6, 7, 8 or 9.");
      phone.reportValidity();
      return;
    }
    if (loading || photoError) return;
    const invalid = Array.from(e.currentTarget.elements).find(el => el.required && ["text", "textarea"].includes(el.type) && !el.value.trim());
    if (invalid) {
      invalid.setCustomValidity("Please enter a meaningful value.");
      invalid.reportValidity();
      invalid.focus();
      return;
    }
    setNotice(true);
  }
  return <main className="report-page">
    <section className="report-hero"><img width="1920" height="427" src="/images/banner-share.jpg" alt="Kind Pet Soul — Every life deserves love" />
    <div className="report-container report-hero-inner">
    <h1 className="report-sr">Report an Animal</h1>
    <nav aria-label="Breadcrumb" className="report-crumb"><Link to="/">Home</Link>
    <span>›</span>
    <span>Report an Animal</span>
    </nav>
    </div>
    </section>
    <section className="report-section">
    <div className="report-container report-intro">
    <div>
    <span className="report-eyebrow">GET INVOLVED / REPORT AN ANIMAL</span>
    <h2>Help an animal in need.</h2>
    <p>Contact the team directly with the animal’s location and a description of the situation.</p><a className="report-button" href="#report-form">Report an animal <ArrowUpRight size={18} /></a>
    </div>
    <aside className="report-urgent"><Phone size={28} />
    <h3>Need urgent help?</h3>
    <p>Contact the team directly. Response depends on availability. Keep a safe distance and leave animal handling to trained responders.</p><a href={contact.phoneLink}>{contact.phone}</a>
    </aside>
    </div>
    </section>
    <section className="report-section" id="report-form">
    <div className="report-container report-form-layout">
    <form className="report-form" onChange={e => {
          e.target.setCustomValidity?.("");
          setNotice(false);
        }} onSubmit={handleSubmit}>
    <span className="report-eyebrow">YOUR DETAILS</span>
    <h2>Prepare an animal report</h2>
    <p>All fields are required unless marked optional. This form cannot send reports. Call {contact.phone} to report an animal in need.</p>
    <div className="report-fields">
    <h3 className="report-wide report-group">01 — Animal details</h3>
    <label>Animal type<select required name="animalType" value={animal} onChange={e => setAnimal(e.target.value)}><option value="">Select an option</option><option>Dog</option><option>Cat</option><option>Other</option></select>
    </label>
    {animal === 'Other' && <label>Specify animal<input name="otherAnimal" required /></label>}<label>Report category<select required name="reportCategory"><option value="">Select an option</option><option>Injured or unwell animal</option><option>Animal in distress</option><option>Suspected cruelty</option><option>Lost or abandoned animal</option></select>
    </label>
    <label>Number of animals (optional)<input name="animalCount" type="number" min="1" step="1" defaultValue="1" />
    </label>
    <h3 className="report-wide report-group">02 — Location and situation</h3>
    <label>Locality<input name="locality" type="text" required />
    </label>
    <label>Nearest landmark (optional)<input name="landmark" type="text" />
    </label>
    <label>Location or Maps link (optional)<input name="locationDetails" type="text" />
    </label>
    <label className="report-wide">Describe the situation<textarea name="description" rows="4" required />
    </label>
    <div className="report-wide report-upload"><label htmlFor="report-photo">Photo (optional) · JPG/PNG, up to 5 MB. Only take a photo if you can do so safely.</label><input id="report-photo" name="photo" ref={uploadRef} type="file" accept="image/jpeg,image/png" onChange={handlePhoto} />{loading && <p role="status">Checking photograph…</p>}{photoError && <div><p role="alert">{photoError}</p><button type="button" onClick={removePhoto}>Continue without photo</button></div>}{photo && <div className="report-preview"><img src={photo.src} alt="Selected report photograph" /><span>{photo.name}</span><button type="button" onClick={removePhoto}>Remove</button></div>}</div>
    <h3 className="report-wide report-group">03 — Contact details</h3>
    <label>Full name<input name="fullName" autoComplete="name" type="text" required />
    </label>
    <label>Phone number<input name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={16} placeholder="e.g. 98XXXXXXXX" title="10 digits starting with 6–9, optionally preceded by +91" required />
    </label>
    </div>
    <label className="report-consent"><input type="checkbox" required /> I confirm that the information is accurate and agree to be contacted about this request.</label>
    <button className="report-button" type="submit" disabled={loading || Boolean(photoError)}>Review report <ArrowUpRight size={18} />
    </button>{notice && <p role="status" className="report-notice">Nothing was sent. Call {contact.phone} to report an animal in need.</p>}</form>
    <aside className="report-sidebar"><ShieldCheck size={34} />
    <h3>Stay safe</h3>
    <p>Keep a safe distance from distressed animals. Do not attempt to restrain or treat them yourself. Contact trained responders.</p><hr />
    <h3>What to report</h3>
    <p>Injured or unwell animals, animals in distress, suspected cruelty or abandoned animals.</p><hr />
    <h3>After you contact the team</h3>
    <ol>
    <li>Share details</li>
    <li>Assessment</li>
    <li>Follow-up</li>
    </ol>
    </aside>
    </div>
    </section>
    </main>;
}
