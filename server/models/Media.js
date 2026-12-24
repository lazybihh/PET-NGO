import mongoose from 'mongoose';

// Existing website content initializes each collection once; subsequent saves never reseed it.
export const defaults = {
  "activities": {
    "categories": [
      {
        "id": "animal-rescue-care",
        "label": "Animal Rescue & Care"
      },
      {
        "id": "animal-feeding",
        "label": "Animal Feeding"
      },
      {
        "id": "human-welfare",
        "label": "Human Welfare"
      },
      {
        "id": "community-awareness",
        "label": "Community & Awareness"
      },
      {
        "id": "donation-drives",
        "label": "Donation Drives"
      },
      {
        "id": "other",
        "label": "Other"
      }
    ],
    "records": [
      {
        "id": "activity-1",
        "images": [
          {
            "src": "/images/home/activity-1.jpg",
            "alt": "A volunteer feeds a donkey carrots",
            "caption": "Feeding a donkey"
          }
        ],
        "location": "",
        "eventDate": null,
        "publishedAt": null,
        "featured": true,
        "published": true,
        "sample": true,
        "slug": "community-feeding",
        "title": "Community feeding initiatives",
        "coverImage": "/images/home/activity-1.jpg",
        "coverAlt": "A volunteer feeds a donkey carrots",
        "summary": "How volunteers can organise regular food and water stops for community animals and leave each location clean.",
        "involvement": "Offer a regular time slot or help collect bowls and supplies.",
        "content": [
          {
            "heading": "Choosing a feeding spot",
            "paragraphs": [
              "Residents often know where animals gather and which paths get busy. A walk through the area with a local welfare team can help identify a quiet spot away from entrances and traffic."
            ]
          },
          {
            "heading": "Sharing a feeding round",
            "paragraphs": [
              "A rota can pair the person bringing food with someone responsible for water and clean bowls. Agreeing on a collection point for used containers helps keep the area clear after each visit."
            ]
          },
          {
            "heading": "Keeping supplies in step",
            "paragraphs": [
              "Ask the coordinator which supplies are running low before bringing a donation. A short note about what remained after the round can guide the next collection."
            ]
          }
        ],
        "additionalPhotoSlots": 1,
        "categoryId": "animal-feeding"
      },
      {
        "id": "activity-2",
        "images": [],
        "location": "",
        "eventDate": null,
        "publishedAt": null,
        "featured": false,
        "published": true,
        "sample": true,
        "slug": "animal-rescue-care",
        "title": "Care for animals in need",
        "coverImage": "/images/home/activity-2.jpg",
        "coverAlt": "A volunteer brushes a horse",
        "summary": "A clear location and a reliable contact can help a rescue team find an animal and coordinate its care.",
        "involvement": "Help with calls, transport coordination or requested supplies.",
        "content": [
          {
            "heading": "Making a useful report",
            "paragraphs": [
              "A street name may cover several blocks. A nearby landmark, the time of the sighting and a description of the animal give a coordinator a clearer starting point."
            ]
          },
          {
            "heading": "Connecting the care team",
            "paragraphs": [
              "A coordinator can pass observations to experienced rescue workers and arrange an assessment by a veterinary professional. Keeping the original contact available helps if the animal moves."
            ]
          },
          {
            "heading": "Supporting a handover",
            "paragraphs": [
              "Volunteers can help answer calls, confirm transport arrangements or collect requested supplies. Agree on one person to pass updates between the rescue team and the clinic."
            ]
          }
        ],
        "categoryId": "animal-rescue-care"
      },
      {
        "id": "activity-3",
        "images": [],
        "location": "",
        "eventDate": null,
        "publishedAt": null,
        "featured": false,
        "published": true,
        "sample": true,
        "slug": "essential-assistance",
        "title": "Essential assistance for families",
        "coverImage": "/images/home/human-welfare.jpg",
        "coverAlt": "A volunteer hands a meal to an older man",
        "summary": "How a conversation about cooking facilities, storage and family preferences can shape a useful food parcel.",
        "involvement": "Help sort essentials or coordinate a convenient collection time.",
        "content": [
          {
            "heading": "Planning a practical parcel",
            "paragraphs": [
              "A family with limited storage may prefer smaller quantities. Asking about staple foods and access to a kitchen helps the team decide whether ingredients or prepared meals would be useful."
            ]
          },
          {
            "heading": "Offering a choice",
            "paragraphs": [
              "Explain which supplies are available and give people room to choose or decline individual items. Pack food separately from household cleaning products and label bags clearly."
            ]
          },
          {
            "heading": "Arranging collection",
            "paragraphs": [
              "A volunteer can confirm a convenient time and check whether the parcel is manageable to carry. Keep collection details private and ask separately for permission to share any photographs."
            ]
          }
        ],
        "categoryId": "human-welfare"
      },
      {
        "id": "activity-4",
        "images": [],
        "location": "",
        "eventDate": null,
        "publishedAt": null,
        "featured": false,
        "published": true,
        "sample": true,
        "slug": "volunteer-participation",
        "title": "Bringing volunteers together",
        "coverImage": "/images/volunteer-intro.jpg",
        "coverAlt": "Volunteers working together with dogs outdoors",
        "summary": "From answering messages to caring for animals, a volunteer shift starts with a task that suits the person taking it on.",
        "involvement": "Share your availability and the kind of task you would like to try.",
        "content": [
          {
            "heading": "Finding a suitable role",
            "paragraphs": [
              "A first conversation can cover time, languages and travel. Someone who can work from home might confirm pickups while a nearby volunteer helps prepare supplies."
            ]
          },
          {
            "heading": "Knowing who to ask",
            "paragraphs": [
              "A short introduction to the coordinator gives new volunteers a place to take questions. Work involving direct animal care needs guidance from experienced team members."
            ]
          },
          {
            "heading": "Leaving a useful update",
            "paragraphs": [
              "At the end of a shift, pass on any unanswered requests and the name of the person following up. This makes it easier for the next volunteer to continue the work."
            ]
          }
        ],
        "categoryId": "community-awareness"
      },
      {
        "id": "activity-5",
        "images": [],
        "location": "",
        "eventDate": null,
        "publishedAt": null,
        "featured": false,
        "published": true,
        "sample": true,
        "slug": "supplies-collection",
        "title": "Collecting essential supplies",
        "coverImage": "/images/donate-supplies-intro.jpg",
        "coverAlt": "Volunteers organise donated supplies beside a table",
        "summary": "A collection drive works best when donors know which items are needed, how to pack them and where to take them.",
        "involvement": "Check current requests or volunteer to sort and label donations.",
        "content": [
          {
            "heading": "Checking the request list",
            "paragraphs": [
              "Storage space and transport can limit what a collection point can accept. A list with item sizes, quantities needed and collection hours helps donors plan a useful contribution."
            ]
          },
          {
            "heading": "Preparing items for handover",
            "paragraphs": [
              "Sort clothing and bedding by size and condition. Keep labels on packaged goods so the receiving team can check contents and dates without opening each parcel."
            ]
          },
          {
            "heading": "Closing the collection",
            "paragraphs": [
              "Volunteers can check incoming items against the list and let donors know when a request has been filled. Arrange transport with the receiving team before loading bulky items."
            ]
          }
        ],
        "categoryId": "donation-drives"
      },
      {
        "id": "activity-6",
        "images": [],
        "location": "",
        "eventDate": null,
        "publishedAt": null,
        "featured": false,
        "published": true,
        "sample": true,
        "slug": "community-awareness",
        "title": "Building a compassionate community",
        "coverImage": "/images/about/about-intro.jpg",
        "coverAlt": "A volunteer sits beside a dog outdoors",
        "summary": "Neighbourhood conversations can help residents agree on shared spaces for animals and a way to raise concerns.",
        "involvement": "Help translate information or organise a neighbourhood conversation.",
        "content": [
          {
            "heading": "Starting with a shared space",
            "paragraphs": [
              "A busy lane might serve as both a school route and a place where dogs rest. Invite residents, shopkeepers and animal caregivers to describe how they use it at different times."
            ]
          },
          {
            "heading": "Making local contacts useful",
            "paragraphs": [
              "A short list of verified welfare contacts can make it easier to report an animal in need. Volunteers can check which areas each group serves and when it accepts calls."
            ]
          },
          {
            "heading": "Inviting more voices",
            "paragraphs": [
              "Offer a way to send questions after the meeting. Translating the main points into languages used locally helps neighbours who could not attend contribute to the next discussion."
            ]
          }
        ],
        "categoryId": "community-awareness"
      },
      {
        "id": "activity-7",
        "images": [],
        "location": "",
        "eventDate": null,
        "publishedAt": null,
        "featured": false,
        "published": true,
        "sample": true,
        "slug": "supporting-welfare",
        "title": "Understanding community needs",
        "coverImage": "/images/request-help-intro.jpg",
        "coverAlt": "A volunteer distributes supplies to families",
        "summary": "A private request for help can reveal practical barriers, from travel costs to an inconvenient pickup time.",
        "involvement": "Help coordinate requests and follow up with permission.",
        "content": [
          {
            "heading": "Listening in private",
            "paragraphs": [
              "Offer a quiet place to talk and explain who will see the information. Begin with the most immediate concern and ask which forms of support would be useful."
            ]
          },
          {
            "heading": "Looking at access",
            "paragraphs": [
              "A collection centre may be nearby yet difficult to reach during working hours. A coordinator can discuss another time or ask whether a trusted person could collect supplies."
            ]
          },
          {
            "heading": "Following up by agreement",
            "paragraphs": [
              "Ask whether the person wants a follow-up and which contact method they prefer. Share only the details needed to arrange the agreed support."
            ]
          }
        ],
        "categoryId": "human-welfare"
      }
    ],
    "heading": "Compassion in action",
    "intro": "Explore how neighbours and volunteers can support animals and families in Rohtak.",
    "metadata": {
      "title": "Compassion in action | Kind Pet Soul",
      "description": "Explore how neighbours and volunteers can support animals and families in Rohtak.",
      "ogImage": ""
    }
  },
  "stories": {
    "categories": [
      {
        "id": "rescue-recovery",
        "label": "Rescue & Recovery"
      },
      {
        "id": "adoption-journeys",
        "label": "Adoption Journeys"
      },
      {
        "id": "human-welfare",
        "label": "Human Welfare"
      },
      {
        "id": "community-impact",
        "label": "Community Impact"
      },
      {
        "id": "other",
        "label": "Other"
      }
    ],
    "records": [
      {
        "id": "story-1",
        "slug": "second-chances",
        "title": "A second chance begins with care",
        "summary": "What happens between a rescue call and the next visit to the vet? A few lines in a care notebook can connect the two.",
        "coverImage": "/images/home/animal-rescue.jpg",
        "coverAlt": "A veterinary caregiver examines a dog",
        "imageSlots": [
          0,
          1
        ],
        "images": [],
        "content": [
          {
            "heading": "The first handover",
            "paragraphs": [
              "A rescue report might begin with a street corner and a time. Someone who knows the dog might add where it usually sleeps or when it last came for food. Those details give the care team a starting point.",
              "At the clinic, a veterinary professional can assess the dog and explain what to watch for. The person taking over for the evening needs to know whom to call and when the next check is due."
            ]
          },
          {
            "heading": "Between visits",
            "paragraphs": [
              "Imagine opening a notebook to find the words “doing better”. The next caregiver still has questions. Did the dog eat? Did it rest comfortably? What changed since the morning?",
              "A short entry in plain language lets the next person pick up the thread. At the follow-up visit, the vet can compare those observations with the original assessment."
            ]
          }
        ],
        "outcomeTitle": "A record that travels",
        "outcome": "Keep the next appointment and the name of the person responsible alongside the daily notes.",
        "location": "",
        "eventDate": null,
        "publishedAt": null,
        "featured": true,
        "published": true,
        "sample": true,
        "categoryId": "rescue-recovery"
      },
      {
        "id": "story-2",
        "slug": "a-place-to-call-home",
        "title": "A place to call home",
        "summary": "A cat’s first evening in a new home might be spent under a chair. How can a family make room for curiosity without rushing introductions?",
        "coverImage": "/images/adoption-2.jpg",
        "coverAlt": "A ginger and white cat looking into the camera",
        "portrait": true,
        "imageSlots": [
          0,
          1
        ],
        "images": [
          {
            "src": "/images/adoption-2-2.jpg",
            "alt": "Ginger and white cat sitting outdoors",
            "caption": "Ginger and white cat sitting outdoors"
          },
          {
            "src": "/images/adoption-2-3.jpg",
            "alt": "Cat resting beside a flowerpot",
            "caption": "Cat resting beside a flowerpot"
          }
        ],
        "content": [
          {
            "heading": "Before the door opens",
            "paragraphs": [
              "A family might picture a cat curled up on the sofa. The more useful question is what the house sounds like at six in the evening, with visitors arriving and dinner under way.",
              "Talking through that routine with a foster caregiver can reveal which parts of the day might feel unfamiliar. A favourite blanket or a familiar sleeping spot can inform how the family prepares a quiet room."
            ]
          },
          {
            "heading": "An invitation to explore",
            "paragraphs": [
              "The open doorway offers a choice. A cat might venture a few steps into the hall, then turn back to the room it knows. A family can leave that route clear and spend time nearby.",
              "An early conversation with the adoption team can cover the small details of settling in, from where the cat prefers to rest to the noises that send it looking for cover."
            ]
          }
        ],
        "outcomeTitle": "Room to choose",
        "outcome": "A quiet retreat gives the cat somewhere familiar to return to after each trip into the house.",
        "location": "",
        "eventDate": null,
        "publishedAt": null,
        "featured": false,
        "published": true,
        "sample": true,
        "categoryId": "adoption-journeys"
      },
      {
        "id": "story-3",
        "slug": "support-with-dignity",
        "title": "Support that begins with dignity",
        "summary": "A meal ready to eat and a bag of ingredients serve different needs. A private conversation can help a volunteer understand which would be welcome.",
        "coverImage": "/images/home/human-welfare.jpg",
        "coverAlt": "A volunteer offers a meal to an older man",
        "imageSlots": [
          0,
          1
        ],
        "images": [],
        "content": [
          {
            "heading": "A question about the kitchen",
            "paragraphs": [
              "A food parcel assumes a place to cook, fuel and somewhere to keep ingredients. Asking about a typical day can bring those practical details into view.",
              "A volunteer can explain what is available and leave time for someone to choose. The answer might include a dietary preference or a request for a smaller package that is easier to carry."
            ]
          },
          {
            "heading": "Who needs to know?",
            "paragraphs": [
              "The person arranging a collection may only need a time and a meeting point. A private account of why help was requested can stay with the person who heard it.",
              "Permission to take or publish a photograph deserves a separate conversation. Someone should feel free to collect a meal and leave without being photographed."
            ]
          }
        ],
        "outcomeTitle": "Privacy at collection",
        "outcome": "Agree on a convenient place and time in advance so people can collect what they need discreetly.",
        "location": "",
        "eventDate": null,
        "publishedAt": null,
        "featured": false,
        "published": true,
        "sample": true,
        "categoryId": "human-welfare"
      },
      {
        "id": "story-4",
        "slug": "kindness-together",
        "title": "The quiet power of showing up",
        "summary": "A feeding round starts well before the bowls come out. Behind it are people checking supplies, arranging lifts and covering shifts.",
        "coverImage": "/images/volunteer-intro.jpg",
        "coverAlt": "Volunteers caring for dogs outdoors",
        "imageSlots": [
          0,
          1
        ],
        "images": [],
        "content": [
          {
            "heading": "The work before a round",
            "paragraphs": [
              "A volunteer with a free afternoon might be able to collect food. Someone with only a few minutes at home could confirm the pickup time. Each needs to know who is waiting at the other end.",
              "A simple rota brings those commitments together. It can also show where a task still needs a name beside it."
            ]
          },
          {
            "heading": "When a plan changes",
            "paragraphs": [
              "Suppose the usual driver is delayed. A message to the coordinator gives another volunteer a chance to offer a lift before anyone sets out.",
              "After the round, a note about leftover supplies helps the next group decide what to bring. That small exchange connects people who may never share a shift."
            ]
          }
        ],
        "outcomeTitle": "An easier handover",
        "outcome": "One named contact for each round gives volunteers a clear place to report changes.",
        "location": "",
        "eventDate": null,
        "publishedAt": null,
        "featured": false,
        "published": true,
        "sample": true,
        "categoryId": "community-impact"
      },
      {
        "id": "story-5",
        "slug": "learning-to-trust",
        "title": "Learning to trust again",
        "summary": "For a wary dog, a familiar voice across the yard may be enough company for one day. The space between dog and caregiver tells part of the story.",
        "coverImage": "/images/adoption-3.jpg",
        "coverAlt": "A black and tan dog outdoors",
        "portrait": true,
        "imageSlots": [
          0
        ],
        "images": [
          {
            "src": "/images/adoption-3-2.jpg",
            "alt": "Black and tan dog standing on grass",
            "caption": "Black and tan dog standing on grass"
          }
        ],
        "content": [
          {
            "heading": "Watching from a distance",
            "paragraphs": [
              "A dog may watch a caregiver from a doorway, then move away as footsteps approach. Staying in sight can take effort in an unfamiliar place.",
              "A caregiver can pay attention to where the dog chooses to pause and how much room it seems to prefer. Those observations can guide a conversation with the care team."
            ]
          },
          {
            "heading": "The value of familiar sounds",
            "paragraphs": [
              "The click of a latch, a bowl set down and the same quiet greeting can become recognisable parts of a day. Keeping a routine gives the dog time to take in each event.",
              "Some days may call for more distance. Recording the surroundings as well as the behaviour helps a qualified caregiver understand what might have changed."
            ]
          }
        ],
        "outcomeTitle": "A quieter measure of trust",
        "outcome": "Choosing to stay nearby can be worth noticing even when the dog keeps its distance.",
        "location": "",
        "eventDate": null,
        "publishedAt": null,
        "featured": false,
        "published": true,
        "sample": true,
        "categoryId": "rescue-recovery"
      },
      {
        "id": "story-6",
        "slug": "new-beginnings",
        "title": "Making room for new beginnings",
        "summary": "Who takes the morning walk when work starts early? Planning for an ordinary weekday can tell a family a lot about adopting a dog.",
        "coverImage": "/images/adoption-4.jpg",
        "coverAlt": "A white and brown dog facing the camera",
        "portrait": true,
        "imageSlots": [
          0
        ],
        "images": [
          {
            "src": "/images/adoption-4-2.jpg",
            "alt": "Brown and white dog standing in a garden",
            "caption": "Brown and white dog standing in a garden"
          }
        ],
        "content": [
          {
            "heading": "Walking through a weekday",
            "paragraphs": [
              "Start with the first person to wake up and the last to return home. Between those times, a dog will need company, exercise and opportunities to rest.",
              "An adoption conversation can explore how those hours fit the particular dog. A busy home may suit one animal while another needs a quieter routine."
            ]
          },
          {
            "heading": "Planning for the exceptions",
            "paragraphs": [
              "A late train, a family trip or a change in working hours can interrupt even a well-planned week. A neighbour or relative might be willing to help if asked in advance.",
              "It also helps to discuss travel to a clinic and the cost of ongoing care. Questions that remain open can be taken back to the adoption team before a decision."
            ]
          }
        ],
        "outcomeTitle": "A backup plan",
        "outcome": "Agree on who can step in for a walk or a visit to the vet when the usual caregiver is away.",
        "location": "",
        "eventDate": null,
        "publishedAt": null,
        "featured": false,
        "published": true,
        "sample": true,
        "categoryId": "adoption-journeys"
      },
      {
        "id": "story-7",
        "slug": "essentials-with-care",
        "title": "Everyday essentials, thoughtful care",
        "summary": "A donated blanket has a journey of its own. Its size, condition and even the way it is packed can determine whether someone can use it.",
        "coverImage": "/images/donate-supplies-intro.jpg",
        "coverAlt": "Volunteers sort supplies at a collection point",
        "imageSlots": [
          0,
          1
        ],
        "images": [],
        "content": [
          {
            "heading": "Starting with a request",
            "paragraphs": [
              "A collection point may have plenty of heavy bedding but few light blankets that fit into a small bag. A current list of requests gives donors a way to check before they pack.",
              "A quick call can also confirm how much space is available and when someone will be there to receive a delivery."
            ]
          },
          {
            "heading": "Inside the parcel",
            "paragraphs": [
              "Picture a table covered with unmarked bags. Each has to be opened before anyone knows which one holds the item a visitor has requested.",
              "A label with the contents and size saves that search. Packing clean items separately also lets a visitor choose a single piece without taking a whole bundle."
            ]
          }
        ],
        "outcomeTitle": "Useful labels",
        "outcome": "Write what is inside each parcel and leave personal details off the outside.",
        "location": "",
        "eventDate": null,
        "publishedAt": null,
        "featured": false,
        "published": true,
        "sample": true,
        "categoryId": "human-welfare"
      }
    ],
    "heading": "Success Stories",
    "intro": "Explore stories of animal care, adoption and community support.",
    "metadata": {
      "title": "Success Stories | Kind Pet Soul",
      "description": "Explore stories of animal care, adoption and community support.",
      "ogImage": ""
    }
  },
  "gallery": {
    "categories": [
      {
        "id": "animal-rescue-care",
        "label": "Animal rescue & care"
      },
      {
        "id": "animal-feeding",
        "label": "Animal feeding"
      },
      {
        "id": "human-welfare",
        "label": "Human welfare"
      },
      {
        "id": "community-volunteers",
        "label": "Community & volunteers"
      },
      {
        "id": "adoption-portraits",
        "label": "Adoption portraits"
      },
      {
        "id": "other",
        "label": "Other"
      }
    ],
    "records": [
      {
        "id": "photo-1",
        "src": "/images/home/animal-rescue.jpg",
        "title": "A caregiver treating an injured calf",
        "portrait": false,
        "categoryId": "animal-rescue-care",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-2",
        "src": "/images/home/animal-feeding.jpg",
        "title": "A volunteer feeding a cow and goat",
        "portrait": false,
        "categoryId": "animal-feeding",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-3",
        "src": "/images/home/gallery-3.jpg",
        "title": "Warm clothing and community support",
        "portrait": false,
        "categoryId": "human-welfare",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-4",
        "src": "/images/home/gallery-1.jpg",
        "title": "A pigeon being cared for outdoors",
        "portrait": false,
        "categoryId": "animal-rescue-care",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-5",
        "src": "/images/volunteer-intro.jpg",
        "title": "Volunteers preparing food packs",
        "portrait": false,
        "categoryId": "community-volunteers",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-6",
        "src": "/images/adoption-1.jpg",
        "title": "Tan and white dog portrait",
        "portrait": true,
        "categoryId": "adoption-portraits",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-7",
        "src": "/images/home/activity-1.jpg",
        "title": "A volunteer feeding a donkey carrots",
        "portrait": false,
        "categoryId": "animal-rescue-care",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-8",
        "src": "/images/home/gallery-2.jpg",
        "title": "Volunteers providing water to cattle",
        "portrait": false,
        "categoryId": "animal-feeding",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-9",
        "src": "/images/home/human-welfare.jpg",
        "title": "A volunteer offering a meal",
        "portrait": false,
        "categoryId": "human-welfare",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-10",
        "src": "/images/home/gallery-4.jpg",
        "title": "Rabbits eating carrots",
        "portrait": false,
        "categoryId": "animal-rescue-care",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-11",
        "src": "/images/home/activity-2.jpg",
        "title": "A volunteer brushing a horse",
        "portrait": false,
        "categoryId": "community-volunteers",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-12",
        "src": "/images/adoption-2.jpg",
        "title": "Ginger and white cat portrait",
        "portrait": true,
        "categoryId": "adoption-portraits",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-13",
        "src": "/images/about/our-story.jpg",
        "title": "A caregiver with a cow and calf",
        "portrait": false,
        "categoryId": "animal-feeding",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-14",
        "src": "/images/request-help-intro.jpg",
        "title": "Distribution of essential supplies",
        "portrait": false,
        "categoryId": "human-welfare",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-15",
        "src": "/images/donate-supplies-intro.jpg",
        "title": "Community supplies collection",
        "portrait": false,
        "categoryId": "community-volunteers",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-16",
        "src": "/images/adoption-3.jpg",
        "title": "Black and tan dog portrait",
        "portrait": true,
        "categoryId": "adoption-portraits",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-17",
        "src": "/images/about/about-intro.jpg",
        "title": "A caregiver with a dog and cat",
        "portrait": false,
        "categoryId": "animal-rescue-care",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-18",
        "src": "/images/home/gallery-5.jpg",
        "title": "Volunteers sorting donated supplies",
        "portrait": false,
        "categoryId": "community-volunteers",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-19",
        "src": "/images/adoption-4.jpg",
        "title": "White and brown dog portrait",
        "portrait": true,
        "categoryId": "adoption-portraits",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-20",
        "src": "/images/adoption-5.jpg",
        "title": "Black and white cat portrait",
        "portrait": true,
        "categoryId": "adoption-portraits",
        "sample": true,
        "published": true
      },
      {
        "id": "photo-21",
        "src": "/images/adoption-6.jpg",
        "title": "Golden brown dog portrait",
        "portrait": true,
        "categoryId": "adoption-portraits",
        "sample": true,
        "published": true
      }
    ],
    "heading": "Compassion in pictures.",
    "intro": "Explore the many ways care, companionship and community support can make a difference for animals and people.",
    "metadata": {
      "title": "Compassion in pictures. | Kind Pet Soul",
      "description": "Explore the many ways care, companionship and community support can make a difference for animals and people.",
      "ogImage": ""
    }
  }
};

// The redesign uses short headings and optional introductory copy. Keep legacy
// saved custom text, and introduce only the fields belonging to each layout.
export const mediaPageCopyDefaults = {
  activities: { eyebrow: 'OUR ACTIVITIES', featuredLabel: 'Featured', cardLinkText: 'View activity', detailHeading: 'About this activity', galleryHeading: 'More from the day', involvementHeading: 'How visitors can help' },
  stories: { eyebrow: 'OUR SUCCESSFUL STORIES', featuredLabel: 'Featured story', cardLinkText: 'Read story', galleryHeading: 'Moments from the journey' },
  gallery: { searchPlaceholder: 'Search in gallery…' },
};
const legacyIntros = Object.fromEntries(Object.entries(defaults).map(([kind, data]) => [kind, data.intro]));
for (const [kind, data] of Object.entries(defaults)) {
  data.intro = '';
  data.pageCopy = { ...mediaPageCopyDefaults[kind] };
}
defaults.stories.heading = 'Every life has a story.';

export function validateMediaPageCopy(kind, input, existing = {}) {
  const fields = mediaPageCopyDefaults[kind];
  if (!fields || (input !== undefined && (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !Object.hasOwn(fields, key))))) {
    throw Object.assign(new Error('Invalid page display text.'), { status: 400 });
  }
  const result = {};
  for (const [key, fallback] of Object.entries(fields)) {
    const value = input?.[key] === undefined ? existing?.[key] ?? fallback : input[key];
    if (typeof value !== 'string' || !value.trim() || value.length > 120) throw Object.assign(new Error(`Invalid display text: ${key}.`), { status: 400 });
    result[key] = value.trim();
  }
  return result;
}
function pagePresentation(data) {
  const legacy = data.pageCopy === undefined;
  const kind = data.key;
  return {
    heading: legacy && kind === 'stories' && data.heading === 'Success Stories' ? defaults.stories.heading : data.heading,
    intro: legacy && kind && data.intro === legacyIntros[kind] ? '' : data.intro,
    pageCopy: kind ? validateMediaPageCopy(kind, data.pageCopy) : (data.pageCopy || {}),
  };
}

export const kinds = ['activities', 'stories', 'gallery'];
export const mediaDemoMode = () => process.env.MEDIA_DEMO_MODE === undefined
  ? process.env.NODE_ENV !== 'production'
  : process.env.MEDIA_DEMO_MODE === 'true';

const schemaOptions = { _id: false, strict: 'throw' };
const text = (max, required = false) => ({ type: String, maxlength: max, required, default: '', trim: true });
const categorySchema = new mongoose.Schema({
  id: { ...text(80, true), match: /^[a-z0-9-]+$/ },
  label: text(80, true),
}, schemaOptions);
const imageSchema = new mongoose.Schema({ src: text(500), alt: text(300), caption: text(500) }, schemaOptions);
const blockSchema = new mongoose.Schema({
  heading: text(200, true),
  paragraphs: [{ type: String, trim: true, maxlength: 12000, required: true }],
}, schemaOptions);
const recordSchema = new mongoose.Schema({
  id: { ...text(80, true), match: /^[a-z0-9-]+$/ },
  slug: { ...text(120), match: /^[a-z0-9-]*$/ },
  title: text(240, true),
  categoryId: text(80, true),
  summary: text(3000),
  coverImage: text(500),
  coverAlt: text(300),
  src: text(500),
  alt: text(300),
  images: { type: [imageSchema], default: [] },
  content: { type: [blockSchema], default: [] },
  imageSlots: { type: [Number], default: [] },
  additionalPhotoSlots: { type: Number, default: 0, min: 0, max: 15 },
  portrait: { type: Boolean, default: false },
  involvement: text(3000),
  outcomeTitle: text(200),
  outcome: text(6000),
  location: text(240),
  eventDate: { type: String, default: null },
  publishedAt: { type: String, default: null },
  featured: { type: Boolean, default: false },
  published: { type: Boolean, default: false },
  sample: { type: Boolean, default: false },
}, schemaOptions);
const metadataSchema = new mongoose.Schema({ title: text(200, true), description: text(500, true), ogImage: text(500) }, schemaOptions);

// One bounded document per media module: category reassignment and record edits
// are committed atomically with a revision check, including on standalone MongoDB.
const mediaSchema = new mongoose.Schema({
  key: { type: String, enum: kinds, unique: true, required: true },
  heading: text(200, true),
  intro: text(2000),
  pageCopy: { type: mongoose.Schema.Types.Mixed },
  metadata: { type: metadataSchema, required: true },
  categories: { type: [categorySchema], required: true },
  records: { type: [recordSchema], required: true },
  revision: { type: Number, default: 0, min: 0 },
}, { timestamps: true, strict: 'throw' });

export const Media = mongoose.model('Media', mediaSchema);
export async function initializeMedia() {
  await Media.init();
  for (const key of kinds) {
    const now = new Date();
    const candidate = new Media({ key, ...defaults[key], createdAt: now, updatedAt: now });
    await candidate.validate();
    await Media.updateOne({ key }, { $setOnInsert: candidate.toObject() }, { upsert: true, setDefaultsOnInsert: false, timestamps: false });
  }
}

export function publicRecord(record, categories) {
  const { categoryId, ...fields } = record;
  return { ...fields, categoryId, category: categories.find(category => category.id === categoryId)?.label || 'Other' };
}
export function publicMedia(data, demo = mediaDemoMode()) {
  return {
    ...pagePresentation(data),
    metadata: data.metadata,
    categories: data.categories,
    records: data.records.filter(record => record.published && (demo || !record.sample)).map(record => publicRecord(record, data.categories)),
  };
}
export function editableMedia(data) {
  const { metadata, categories, records, revision, updatedAt } = data;
  return { ...pagePresentation(data), metadata, categories, records, revision, updatedAt };
}

function invalid(message) { throw Object.assign(new Error(message), { status: 400 }); }
export function applyCategories(data, categories) {
  if (!Array.isArray(categories) || categories.length < 1 || categories.length > 80) invalid('Use between 1 and 80 categories.');
  const ids = new Set();
  const labels = new Set();
  const clean = categories.map(category => {
    if (!category || typeof category.id !== 'string' || !/^[a-z0-9-]{1,80}$/.test(category.id) || typeof category.label !== 'string') invalid('Invalid category.');
    const label = category.label.trim();
    const normalized = label.toLowerCase();
    if (!label || label.length > 80 || ['all', 'all photos', 'all categories'].includes(normalized) || (normalized === 'other') !== (category.id === 'other') || (category.id === 'other' && label !== 'Other')) invalid('Choose a valid, unique category name. Other is protected.');
    if (ids.has(category.id) || labels.has(normalized)) invalid('Category names and IDs must be unique.');
    ids.add(category.id);
    labels.add(normalized);
    return { id: category.id, label };
  });
  if (!ids.has('other')) invalid('The Other category cannot be deleted.');
  data.categories = clean;
  // No records or image references are deleted, including drafts and examples.
  data.records = data.records.map(record => ids.has(record.categoryId) ? record : { ...record, categoryId: 'other' });
  return data;
}

export function validateMedia(data, kind) {
  applyCategories(data, data.categories);
  data.pageCopy = validateMediaPageCopy(kind, data.pageCopy);
  if (data.records.length > 1000) invalid('This collection has reached its 1,000-record limit.');
  const ids = new Set();
  const slugs = new Set();
  for (const record of data.records) {
    if (ids.has(record.id)) invalid('Duplicate record ID.');
    ids.add(record.id);
    if (kind !== 'gallery') {
      if (!record.slug || slugs.has(record.slug)) invalid('Every record needs a unique URL slug.');
      slugs.add(record.slug);
      if (!record.summary || !record.content?.length || record.content.length > 25 || record.content.some(block => !block.paragraphs?.length || block.paragraphs.length > 15 || block.paragraphs.some(p => !p.trim()))) invalid('Provide a summary and complete article sections.');
    }
    if ((record.images?.length || 0) > 15) invalid('Use at most 15 additional photographs per record.');
    if (record.imageSlots?.some(index => !Number.isInteger(index) || index < 0 || index >= record.content.length) || new Set(record.imageSlots).size !== record.imageSlots?.length) invalid('Invalid story photograph slots.');
    if (record.published && kind === 'gallery' && !record.src) invalid('A published gallery record needs a photograph.');
    for (const date of [record.eventDate, record.publishedAt]) {
      if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)) invalid('Enter a valid date.');
    }
  }
  if (Buffer.byteLength(JSON.stringify(data)) > 10 * 1024 * 1024) invalid('This media collection has reached its storage limit.');
  return data;
}
