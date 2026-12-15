export const activityCategories = ['Animal Rescue & Care', 'Animal Feeding', 'Human Welfare', 'Community & Awareness', 'Donation Drives'];

const examples = [
  ['community-feeding', 'Community feeding initiatives', 1, 'home/animal-feeding.jpg', 'Providing regular access to food and clean water is an important part of caring for community animals.', 'Planning feeding locations, maintaining clean surroundings and coordinating supplies can help make feeding initiatives consistent and considerate of the community.', 'A documented activity report could include feeding locations, supplies distributed and follow-up needs.', ['home/activity-1.jpg']],
  ['animal-rescue-care', 'Care for animals in need', 0, 'home/animal-rescue.jpg', 'Timely support and compassionate care can help animals in vulnerable situations.', 'Rescue initiatives require coordination with experienced animal welfare workers and appropriate veterinary care. Community members can help by reporting concerns and providing accurate location information.', 'A verified report could describe the care provided and any ongoing rehabilitation needs.', []],
  ['essential-assistance', 'Essential assistance for families', 2, 'home/human-welfare.jpg', 'Community support can help people access everyday essentials with dignity.', 'Assistance initiatives can begin with understanding individual needs, organising appropriate supplies and arranging respectful distribution.', 'A verified report could document the type of assistance provided without exposing private beneficiary information.', []],
  ['volunteer-participation', 'Bringing volunteers together', 3, 'volunteer-intro.jpg', 'Volunteers can contribute their time and skills to a range of welfare initiatives.', 'Orientation, clear responsibilities and coordination with the organisation can help volunteers contribute safely and effectively.', 'A future activity report could highlight volunteer contributions and lessons learned.', []],
  ['supplies-collection', 'Collecting essential supplies', 4, 'donate-supplies-intro.jpg', 'Useful supplies can support animal care and human welfare initiatives.', 'Collection drives can focus on requested items, checking their condition and coordinating handover with the organisation.', 'A verified report could list accepted supplies and their intended use.', []],
  ['community-awareness', 'Building a compassionate community', 3, 'about/about-intro.jpg', 'Awareness initiatives can encourage responsible and compassionate treatment of animals and people.', 'Community conversations can introduce welfare resources, responsible reporting and opportunities to support local initiatives.', 'A documented report could summarise the topics discussed and future opportunities for participation.', []],
  ['supporting-welfare', 'Understanding community needs', 2, 'request-help-intro.jpg', 'Listening to people and understanding their circumstances is central to meaningful assistance.', 'A needs-led approach can help identify appropriate support while respecting privacy and individual preferences.', 'A future report could describe verified assistance and follow-up arrangements with consent.', []]
];

export const media = examples.map(([slug, title, category, image, summary, work, outcome, images], index) => ({
  id: `activity-${index + 1}`, slug, type: 'activity', title, category: activityCategories[category], summary,
  coverImage: `/images/${image}`, coverAlt: `Illustrative photograph for ${title.toLowerCase()}`,
  images: images.map(path => ({ src: `/images/${path}`, alt: 'Illustrative activity photograph', caption: 'Illustrative photograph' })),
  content: [{ heading: 'About the initiative', paragraphs: [summary] }, { heading: 'What the initiative involves', paragraphs: [work] }, { heading: 'Documenting outcomes', paragraphs: [outcome] }],
  location: '', eventDate: null, publishedAt: null, featured: index === 0, published: true, sample: true
}));
export const visibleActivities = media.filter(item => item.type === 'activity' && item.published);
export function formatMediaDate(value) {
  if (!value) return '';
  const date = new Date(value.length === 10 ? `${value}T00:00:00+05:30` : value);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(date);
}
