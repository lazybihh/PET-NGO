export const activityCategories = ['Animal Rescue & Care', 'Animal Feeding', 'Human Welfare', 'Community & Awareness', 'Donation Drives'];

const examples = [
  {
    slug: 'community-feeding',
    title: 'Community feeding initiatives',
    category: activityCategories[1],
    coverImage: '/images/home/animal-feeding.jpg',
    coverAlt: 'A volunteer sets out bowls for dogs on a neighbourhood street',
    summary: 'How volunteers can organise regular food and water stops for community animals and leave each location clean.',
    involvement: 'Offer a regular time slot or help collect bowls and supplies.',
    content: [
      {
        heading: 'Choosing a feeding spot',
        paragraphs: ['Residents often know where animals gather and which paths get busy. A walk through the area with a local welfare team can help identify a quiet spot away from entrances and traffic.']
      },
      {
        heading: 'Sharing a feeding round',
        paragraphs: ['A rota can pair the person bringing food with someone responsible for water and clean bowls. Agreeing on a collection point for used containers helps keep the area clear after each visit.']
      },
      {
        heading: 'Keeping supplies in step',
        paragraphs: ['Ask the coordinator which supplies are running low before bringing a donation. A short note about what remained after the round can guide the next collection.']
      }
    ],
    images: [{
      src: '/images/home/activity-1.jpg',
      alt: 'Volunteers washing a dog outdoors',
      caption: 'Volunteers helping with animal care'
    }],
    additionalPhotoSlots: 1
  },
  {
    slug: 'animal-rescue-care',
    title: 'Care for animals in need',
    category: activityCategories[0],
    coverImage: '/images/home/animal-rescue.jpg',
    coverAlt: 'A veterinary caregiver examines a dog',
    summary: 'A clear location and a reliable contact can help a rescue team find an animal and coordinate its care.',
    involvement: 'Help with calls, transport coordination or requested supplies.',
    content: [
      {
        heading: 'Making a useful report',
        paragraphs: ['A street name may cover several blocks. A nearby landmark, the time of the sighting and a description of the animal give a coordinator a clearer starting point.']
      },
      {
        heading: 'Connecting the care team',
        paragraphs: ['A coordinator can pass observations to experienced rescue workers and arrange an assessment by a veterinary professional. Keeping the original contact available helps if the animal moves.']
      },
      {
        heading: 'Supporting a handover',
        paragraphs: ['Volunteers can help answer calls, confirm transport arrangements or collect requested supplies. Agree on one person to pass updates between the rescue team and the clinic.']
      }
    ]
  },
  {
    slug: 'essential-assistance',
    title: 'Essential assistance for families',
    category: activityCategories[2],
    coverImage: '/images/home/human-welfare.jpg',
    coverAlt: 'A volunteer hands a meal to an older man',
    summary: 'How a conversation about cooking facilities, storage and family preferences can shape a useful food parcel.',
    involvement: 'Help sort essentials or coordinate a convenient collection time.',
    content: [
      {
        heading: 'Planning a practical parcel',
        paragraphs: ['A family with limited storage may prefer smaller quantities. Asking about staple foods and access to a kitchen helps the team decide whether ingredients or prepared meals would be useful.']
      },
      {
        heading: 'Offering a choice',
        paragraphs: ['Explain which supplies are available and give people room to choose or decline individual items. Pack food separately from household cleaning products and label bags clearly.']
      },
      {
        heading: 'Arranging collection',
        paragraphs: ['A volunteer can confirm a convenient time and check whether the parcel is manageable to carry. Keep collection details private and ask separately for permission to share any photographs.']
      }
    ]
  },
  {
    slug: 'volunteer-participation',
    title: 'Bringing volunteers together',
    category: activityCategories[3],
    coverImage: '/images/volunteer-intro.jpg',
    coverAlt: 'Volunteers working together with dogs outdoors',
    summary: 'From answering messages to caring for animals, a volunteer shift starts with a task that suits the person taking it on.',
    involvement: 'Share your availability and the kind of task you would like to try.',
    content: [
      {
        heading: 'Finding a suitable role',
        paragraphs: ['A first conversation can cover time, languages and travel. Someone who can work from home might confirm pickups while a nearby volunteer helps prepare supplies.']
      },
      {
        heading: 'Knowing who to ask',
        paragraphs: ['A short introduction to the coordinator gives new volunteers a place to take questions. Work involving direct animal care needs guidance from experienced team members.']
      },
      {
        heading: 'Leaving a useful update',
        paragraphs: ['At the end of a shift, pass on any unanswered requests and the name of the person following up. This makes it easier for the next volunteer to continue the work.']
      }
    ]
  },
  {
    slug: 'supplies-collection',
    title: 'Collecting essential supplies',
    category: activityCategories[4],
    coverImage: '/images/donate-supplies-intro.jpg',
    coverAlt: 'Volunteers organise donated supplies beside a table',
    summary: 'A collection drive works best when donors know which items are needed, how to pack them and where to take them.',
    involvement: 'Check current requests or volunteer to sort and label donations.',
    content: [
      {
        heading: 'Checking the request list',
        paragraphs: ['Storage space and transport can limit what a collection point can accept. A list with item sizes, quantities needed and collection hours helps donors plan a useful contribution.']
      },
      {
        heading: 'Preparing items for handover',
        paragraphs: ['Sort clothing and bedding by size and condition. Keep labels on packaged goods so the receiving team can check contents and dates without opening each parcel.']
      },
      {
        heading: 'Closing the collection',
        paragraphs: ['Volunteers can check incoming items against the list and let donors know when a request has been filled. Arrange transport with the receiving team before loading bulky items.']
      }
    ]
  },
  {
    slug: 'community-awareness',
    title: 'Building a compassionate community',
    category: activityCategories[3],
    coverImage: '/images/about/about-intro.jpg',
    coverAlt: 'A volunteer sits beside a dog outdoors',
    summary: 'Neighbourhood conversations can help residents agree on shared spaces for animals and a way to raise concerns.',
    involvement: 'Help translate information or organise a neighbourhood conversation.',
    content: [
      {
        heading: 'Starting with a shared space',
        paragraphs: ['A busy lane might serve as both a school route and a place where dogs rest. Invite residents, shopkeepers and animal caregivers to describe how they use it at different times.']
      },
      {
        heading: 'Making local contacts useful',
        paragraphs: ['A short list of verified welfare contacts can make it easier to report an animal in need. Volunteers can check which areas each group serves and when it accepts calls.']
      },
      {
        heading: 'Inviting more voices',
        paragraphs: ['Offer a way to send questions after the meeting. Translating the main points into languages used locally helps neighbours who could not attend contribute to the next discussion.']
      }
    ]
  },
  {
    slug: 'supporting-welfare',
    title: 'Understanding community needs',
    category: activityCategories[2],
    coverImage: '/images/request-help-intro.jpg',
    coverAlt: 'A volunteer distributes supplies to families',
    summary: 'A private request for help can reveal practical barriers, from travel costs to an inconvenient pickup time.',
    involvement: 'Help coordinate requests and follow up with permission.',
    content: [
      {
        heading: 'Listening in private',
        paragraphs: ['Offer a quiet place to talk and explain who will see the information. Begin with the most immediate concern and ask which forms of support would be useful.']
      },
      {
        heading: 'Looking at access',
        paragraphs: ['A collection centre may be nearby yet difficult to reach during working hours. A coordinator can discuss another time or ask whether a trusted person could collect supplies.']
      },
      {
        heading: 'Following up by agreement',
        paragraphs: ['Ask whether the person wants a follow-up and which contact method they prefer. Share only the details needed to arrange the agreed support.']
      }
    ]
  }
];

export const media = examples.map((item, index) => ({
  id: `activity-${index + 1}`,
  type: 'activity',
  images: [],
  location: '',
  eventDate: null,
  publishedAt: null,
  featured: index === 0,
  published: true,
  sample: true,
  ...item
}));

export const visibleActivities = media.filter(item => item.type === 'activity' && item.published);
export function formatMediaDate(value) {
  if (!value) return '';
  const date = new Date(value.length === 10 ? `${value}T00:00:00+05:30` : value);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(date);
}


export const storyCategories = ['Rescue & Recovery', 'Adoption Journeys', 'Human Welfare', 'Community Impact'];
const storyExamples = [
  {
    id: "story-1",
    slug: "second-chances",
    title: "A second chance begins with care",
    category: storyCategories[0],
    summary: "What happens between a rescue call and the next visit to the vet? A few lines in a care notebook can connect the two.",
    coverImage: "/images/home/animal-rescue.jpg",
    coverAlt: "A veterinary caregiver examines a dog",
    imageSlots: [0, 1],
    images: [],
    content: [
      {
        heading: "The first handover",
        paragraphs: [
          "A rescue report might begin with a street corner and a time. Someone who knows the dog might add where it usually sleeps or when it last came for food. Those details give the care team a starting point.",
          "At the clinic, a veterinary professional can assess the dog and explain what to watch for. The person taking over for the evening needs to know whom to call and when the next check is due."
        ]
      },
      {
        heading: "Between visits",
        paragraphs: [
          "Imagine opening a notebook to find the words “doing better”. The next caregiver still has questions. Did the dog eat? Did it rest comfortably? What changed since the morning?",
          "A short entry in plain language lets the next person pick up the thread. At the follow-up visit, the vet can compare those observations with the original assessment."
        ]
      }
    ],
    outcomeTitle: "A record that travels",
    outcome: "Keep the next appointment and the name of the person responsible alongside the daily notes."
  },
  {
    id: "story-2",
    slug: "a-place-to-call-home",
    title: "A place to call home",
    category: storyCategories[1],
    summary: "A cat’s first evening in a new home might be spent under a chair. How can a family make room for curiosity without rushing introductions?",
    coverImage: "/images/adoption-2.jpg",
    coverAlt: "A ginger and white cat looking into the camera",
    portrait: true,
    imageSlots: [0, 1],
    images: [
      {
        src: "/images/adoption-2-2.jpg",
        alt: "Ginger and white cat sitting outdoors",
        caption: "Ginger and white cat sitting outdoors"
      },
      {
        src: "/images/adoption-2-3.jpg",
        alt: "Cat resting beside a flowerpot",
        caption: "Cat resting beside a flowerpot"
      }
    ],
    content: [
      {
        heading: "Before the door opens",
        paragraphs: [
          "A family might picture a cat curled up on the sofa. The more useful question is what the house sounds like at six in the evening, with visitors arriving and dinner under way.",
          "Talking through that routine with a foster caregiver can reveal which parts of the day might feel unfamiliar. A favourite blanket or a familiar sleeping spot can inform how the family prepares a quiet room."
        ]
      },
      {
        heading: "An invitation to explore",
        paragraphs: [
          "The open doorway offers a choice. A cat might venture a few steps into the hall, then turn back to the room it knows. A family can leave that route clear and spend time nearby.",
          "An early conversation with the adoption team can cover the small details of settling in, from where the cat prefers to rest to the noises that send it looking for cover."
        ]
      }
    ],
    outcomeTitle: "Room to choose",
    outcome: "A quiet retreat gives the cat somewhere familiar to return to after each trip into the house."
  },
  {
    id: "story-3",
    slug: "support-with-dignity",
    title: "Support that begins with dignity",
    category: storyCategories[2],
    summary: "A meal ready to eat and a bag of ingredients serve different needs. A private conversation can help a volunteer understand which would be welcome.",
    coverImage: "/images/home/human-welfare.jpg",
    coverAlt: "A volunteer offers a meal to an older man",
    imageSlots: [0, 1],
    images: [],
    content: [
      {
        heading: "A question about the kitchen",
        paragraphs: [
          "A food parcel assumes a place to cook, fuel and somewhere to keep ingredients. Asking about a typical day can bring those practical details into view.",
          "A volunteer can explain what is available and leave time for someone to choose. The answer might include a dietary preference or a request for a smaller package that is easier to carry."
        ]
      },
      {
        heading: "Who needs to know?",
        paragraphs: [
          "The person arranging a collection may only need a time and a meeting point. A private account of why help was requested can stay with the person who heard it.",
          "Permission to take or publish a photograph deserves a separate conversation. Someone should feel free to collect a meal and leave without being photographed."
        ]
      }
    ],
    outcomeTitle: "Privacy at collection",
    outcome: "Agree on a convenient place and time in advance so people can collect what they need discreetly."
  },
  {
    id: "story-4",
    slug: "kindness-together",
    title: "The quiet power of showing up",
    category: storyCategories[3],
    summary: "A feeding round starts well before the bowls come out. Behind it are people checking supplies, arranging lifts and covering shifts.",
    coverImage: "/images/volunteer-intro.jpg",
    coverAlt: "Volunteers caring for dogs outdoors",
    imageSlots: [0, 1],
    images: [],
    content: [
      {
        heading: "The work before a round",
        paragraphs: [
          "A volunteer with a free afternoon might be able to collect food. Someone with only a few minutes at home could confirm the pickup time. Each needs to know who is waiting at the other end.",
          "A simple rota brings those commitments together. It can also show where a task still needs a name beside it."
        ]
      },
      {
        heading: "When a plan changes",
        paragraphs: [
          "Suppose the usual driver is delayed. A message to the coordinator gives another volunteer a chance to offer a lift before anyone sets out.",
          "After the round, a note about leftover supplies helps the next group decide what to bring. That small exchange connects people who may never share a shift."
        ]
      }
    ],
    outcomeTitle: "An easier handover",
    outcome: "One named contact for each round gives volunteers a clear place to report changes."
  },
  {
    id: "story-5",
    slug: "learning-to-trust",
    title: "Learning to trust again",
    category: storyCategories[0],
    summary: "For a wary dog, a familiar voice across the yard may be enough company for one day. The space between dog and caregiver tells part of the story.",
    coverImage: "/images/adoption-3.jpg",
    coverAlt: "A black and tan dog outdoors",
    portrait: true,
    imageSlots: [0],
    images: [
      {
        src: "/images/adoption-3-2.jpg",
        alt: "Black and tan dog standing on grass",
        caption: "Black and tan dog standing on grass"
      }
    ],
    content: [
      {
        heading: "Watching from a distance",
        paragraphs: [
          "A dog may watch a caregiver from a doorway, then move away as footsteps approach. Staying in sight can take effort in an unfamiliar place.",
          "A caregiver can pay attention to where the dog chooses to pause and how much room it seems to prefer. Those observations can guide a conversation with the care team."
        ]
      },
      {
        heading: "The value of familiar sounds",
        paragraphs: [
          "The click of a latch, a bowl set down and the same quiet greeting can become recognisable parts of a day. Keeping a routine gives the dog time to take in each event.",
          "Some days may call for more distance. Recording the surroundings as well as the behaviour helps a qualified caregiver understand what might have changed."
        ]
      }
    ],
    outcomeTitle: "A quieter measure of trust",
    outcome: "Choosing to stay nearby can be worth noticing even when the dog keeps its distance."
  },
  {
    id: "story-6",
    slug: "new-beginnings",
    title: "Making room for new beginnings",
    category: storyCategories[1],
    summary: "Who takes the morning walk when work starts early? Planning for an ordinary weekday can tell a family a lot about adopting a dog.",
    coverImage: "/images/adoption-4.jpg",
    coverAlt: "A white and brown dog facing the camera",
    portrait: true,
    imageSlots: [0],
    images: [
      {
        src: "/images/adoption-4-2.jpg",
        alt: "Brown and white dog standing in a garden",
        caption: "Brown and white dog standing in a garden"
      }
    ],
    content: [
      {
        heading: "Walking through a weekday",
        paragraphs: [
          "Start with the first person to wake up and the last to return home. Between those times, a dog will need company, exercise and opportunities to rest.",
          "An adoption conversation can explore how those hours fit the particular dog. A busy home may suit one animal while another needs a quieter routine."
        ]
      },
      {
        heading: "Planning for the exceptions",
        paragraphs: [
          "A late train, a family trip or a change in working hours can interrupt even a well-planned week. A neighbour or relative might be willing to help if asked in advance.",
          "It also helps to discuss travel to a clinic and the cost of ongoing care. Questions that remain open can be taken back to the adoption team before a decision."
        ]
      }
    ],
    outcomeTitle: "A backup plan",
    outcome: "Agree on who can step in for a walk or a visit to the vet when the usual caregiver is away."
  },
  {
    id: "story-7",
    slug: "essentials-with-care",
    title: "Everyday essentials, thoughtful care",
    category: storyCategories[2],
    summary: "A donated blanket has a journey of its own. Its size, condition and even the way it is packed can determine whether someone can use it.",
    coverImage: "/images/donate-supplies-intro.jpg",
    coverAlt: "Volunteers sort supplies at a collection point",
    imageSlots: [0, 1],
    images: [],
    content: [
      {
        heading: "Starting with a request",
        paragraphs: [
          "A collection point may have plenty of heavy bedding but few light blankets that fit into a small bag. A current list of requests gives donors a way to check before they pack.",
          "A quick call can also confirm how much space is available and when someone will be there to receive a delivery."
        ]
      },
      {
        heading: "Inside the parcel",
        paragraphs: [
          "Picture a table covered with unmarked bags. Each has to be opened before anyone knows which one holds the item a visitor has requested.",
          "A label with the contents and size saves that search. Packing clean items separately also lets a visitor choose a single piece without taking a whole bundle."
        ]
      }
    ],
    outcomeTitle: "Useful labels",
    outcome: "Write what is inside each parcel and leave personal details off the outside."
  }
];

media.push(...storyExamples.map(story => ({
  ...story,
  type: 'story',
  location: '',
  eventDate: null,
  publishedAt: null,
  featured: story.slug === 'second-chances',
  published: true,
  sample: true
})));

export const visibleStories = media.filter(item => item.type === 'story' && item.published);
