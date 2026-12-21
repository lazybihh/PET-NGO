import './PhotoPicker.css';

const guidance = {
  pet: [
    'Show only your pet. Leave out people, addresses and identifying documents.',
    'We need your consent during follow-up before using photos in a reviewed adoption listing.',
  ],
  human: [
    'Show only the location. Exclude people, injuries, medical records and identifying details.',
    'Never delay emergency help or risk your safety for a photo.',
  ],
  animal: ['Never put yourself or anyone else at risk to take a photo.'],
};

export default function PhotoPicker({ kind, guideId, loading, count, children }) {
  return <>
    <div className="photo-guide" id={guideId}>
      <strong>Up to 3 JPG or PNG photos · 5 MB each</strong>
      <ul>
        <li>Only signed-in administrators can view uploads.</li>
        {guidance[kind].map(note => <li key={note}>{note}</li>)}
      </ul>
    </div>
    <div className="photo-picker">
      <div className="photo-picker-control">
        <span aria-hidden="true">Choose photos</span>
        {children}
      </div>
      <span role="status">{loading ? 'Checking photos…' : count + ' of 3 selected'}</span>
    </div>
  </>;
}
