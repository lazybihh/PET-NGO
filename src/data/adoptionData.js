
// Development sample profiles only.
// Replace with verified NGO animal records before publishing.

export const animals = [
  {
    id: 'milo',
    slug: 'milo',
    name: 'Milo',
    species: 'Dog',
    age: 'Young',
    gender: 'Male',
    breed: 'Indie',
    status: 'available',
    published: true,
    featured: true,
    sample: true,

    images: [
      '/images/adoption-1.jpg',
      '/images/adoption-1-2.jpg',
      '/images/adoption-1-3.jpg',
    ],

    summary:
      'A cheerful little companion with a bright smile.',

    description:
      'Meet Milo, a young tan Indie dog with a warm expression and beautiful white markings. His sample profile represents the loving companions who deserve a safe and caring forever home.',

    careRequirements: '',
    health: {},
    compatibility: {},
    specialCare: null,
  },

  {
    id: 'luna',
    slug: 'luna',
    name: 'Luna',
    species: 'Cat',
    age: 'Young',
    gender: 'Female',
    breed: 'Domestic Shorthair',
    status: 'available',
    published: true,
    featured: true,
    sample: true,

    images: [
      '/images/adoption-2.jpg',
      '/images/adoption-2-2.jpg',
      '/images/adoption-2-3.jpg',
    ],

    summary:
      'A beautiful ginger and white feline companion.',

    description:
      'Luna is a young cat with lovely ginger and white markings and expressive eyes. Her sample profile highlights the importance of providing cats with a comfortable, secure and loving home.',

    careRequirements: '',
    health: {},
    compatibility: {},
    specialCare: null,
  },

  {
    id: 'bruno',
    slug: 'bruno',
    name: 'Bruno',
    species: 'Dog',
    age: 'Adult',
    gender: 'Male',
    breed: 'Indie',
    status: 'available',
    published: true,
    featured: true,
    sample: true,

    images: [
      '/images/adoption-3.jpg',
      '/images/adoption-3-2.jpg',
      '/images/adoption-3-3.jpg',
    ],

    summary:
      'A handsome black and tan companion with a lovely smile.',

    description:
      'Bruno is an adult Indie dog with distinctive black and tan markings. His sample profile reminds us that adult animals deserve just as much love, attention and opportunity as younger animals.',

    careRequirements: '',
    health: {},
    compatibility: {},
    specialCare: null,
  },

  {
    id: 'bella',
    slug: 'bella',
    name: 'Bella',
    species: 'Dog',
    age: 'Young',
    gender: 'Female',
    breed: 'Indie',
    status: 'available',
    published: true,
    featured: true,
    sample: true,

    images: [
      '/images/adoption-4.jpg',
      '/images/adoption-4-2.jpg',
      '/images/adoption-4-3.jpg',
    ],

    summary:
      'A lovely young soul with beautiful brown and white markings.',

    description:
      'Bella is a young Indie dog with a white coat, warm brown patches and an expressive face. Her sample profile represents the many young animals who deserve patience, kindness and a permanent home.',

    careRequirements: '',
    health: {},
    compatibility: {},
    specialCare: null,
  },

  {
    id: 'oreo',
    slug: 'oreo',
    name: 'Oreo',
    species: 'Cat',
    age: 'Adult',
    gender: 'Male',
    breed: 'Domestic Shorthair',
    status: 'available',
    published: true,
    featured: false,
    sample: true,

    images: [
      '/images/adoption-5.jpg',
      '/images/adoption-5-2.jpg',
      '/images/adoption-5-3.jpg',
    ],

    summary:
      'A striking black and white cat with expressive green eyes.',

    description:
      'Oreo is an adult cat with a distinctive black and white coat. His sample profile celebrates the companionship that adult cats can bring to a caring and responsible household.',

    careRequirements: '',
    health: {},
    compatibility: {},
    specialCare: null,
  },

  {
    id: 'daisy',
    slug: 'daisy',
    name: 'Daisy',
    species: 'Dog',
    age: 'Adult',
    gender: 'Female',
    breed: 'Indie',
    status: 'available',
    published: true,
    featured: false,
    sample: true,

    images: [
      '/images/adoption-6.jpg',
      '/images/adoption-6-2.jpg',
      '/images/adoption-6-3.jpg',
    ],

    summary:
      'A golden-brown companion with a warm and welcoming expression.',

    description:
      'Daisy is an adult dog with a beautiful golden-brown coat. Her sample profile represents the importance of giving every animal, regardless of age, an opportunity to find a loving home.',

    careRequirements: '',
    health: {},
    compatibility: {},
    specialCare: null,
  },
];

// Only published animals with appropriate statuses
// are visible on the public adoption pages.

export const visibleAnimals = animals.filter(
  (animal) =>
    animal.published &&
    ['available', 'pending'].includes(animal.status)
);
