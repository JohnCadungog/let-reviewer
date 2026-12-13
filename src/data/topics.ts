/** Sample TOS topics with level-path cards. Replace or remove them from Settings and content. */
export interface SampleTopic {
  subject: string
  title: string
  levels: [string, string][][] // levels → cards [front, back]
  questions?: { stem: string; choices: string[]; answer: number; explanation: string }[]
}

export const SAMPLE_TOPICS: SampleTopic[] = [
  {
    subject: 'math',
    title: 'Statistics basics',
    levels: [
      [
        ['Mean', 'The average: add all values, divide by how many there are'],
        ['Median', 'The middle value when the data is arranged in order'],
        ['Mode', 'The value that appears most often'],
        ['Range', 'Highest value minus lowest value'],
        ['Mean of 4, 6, 8', '6'],
        ['Median of 3, 9, 5, 7, 1', '5 (ordered: 1, 3, 5, 7, 9)'],
      ],
      [
        ['Standard deviation', 'How far scores spread from the mean, on average'],
        ['Variance', 'The square of the standard deviation'],
        ['Normal curve', 'Bell-shaped, symmetric; mean = median = mode'],
        ['Percentile rank', 'The percent of scores that fall below a given score'],
        ['Mode of 2, 4, 4, 5, 7', '4'],
        ['Range of 12, 30, 18, 25', '18 (30 − 12)'],
      ],
    ],
  },
  {
    subject: 'rizal',
    title: 'Rizal’s major works',
    levels: [
      [
        ['Noli Me Tángere', 'Published 1887 in Berlin; exposes abuses of the friars'],
        ['El Filibusterismo', 'Published 1891 in Ghent; darker sequel to the Noli'],
        ['Mi Último Adiós', 'Farewell poem written before his execution in 1896'],
        ['A la Juventud Filipina', '1879 poem: the youth are the “fair hope of the Fatherland”'],
        ['Annotated Morga’s Sucesos', '1890; showed the Philippines had a culture before Spain'],
      ],
      [
        ['La Solidaridad', 'Propaganda Movement newspaper Rizal wrote for'],
        ['Exile in Dapitan', '1892 to 1896'],
        ['Execution', 'December 30, 1896, at Bagumbayan'],
        ['Noli dedication', '“To my country” (A mi Patria)'],
        ['El Fili dedication', 'The three martyr priests, GomBurZa'],
      ],
    ],
    questions: [
      {
        stem: 'Where was El Filibusterismo first published?',
        choices: ['Berlin', 'Madrid', 'Ghent', 'Hong Kong'],
        answer: 2,
        explanation: 'El Filibusterismo was printed in Ghent, Belgium, in 1891.',
      },
    ],
  },
  {
    subject: 'assess',
    title: 'Validity and reliability',
    levels: [
      [
        ['Validity', 'The test measures what it is supposed to measure'],
        ['Reliability', 'The test gives consistent results'],
        ['Objectivity', 'Scoring is the same whoever checks the test'],
        ['Content validity', 'The items match the lessons taught (use a TOS)'],
        ['Can a test be reliable but not valid?', 'Yes. Consistent scores can still measure the wrong thing'],
      ],
      [
        ['Test-retest', 'Same test given twice to the same group; checks stability'],
        ['Split-half', 'Scores on odd vs even items are correlated'],
        ['KR-20', 'Reliability formula for right/wrong items'],
        ['Item difficulty index', 'Proportion of students who answered the item correctly'],
        ['Discrimination index', 'How well an item separates high and low scorers'],
      ],
    ],
  },
  {
    subject: 'learn',
    title: 'Piaget’s stages',
    levels: [
      [
        ['Sensorimotor', 'Birth to 2 years; learns through senses; object permanence'],
        ['Preoperational', '2 to 7 years; symbols and pretend play; egocentric'],
        ['Concrete operational', '7 to 11 years; logic with real objects; conservation'],
        ['Formal operational', '12 years and up; abstract and hypothetical thinking'],
        ['Conservation', 'Knowing amount stays the same even when shape changes'],
        ['Schema', 'A mental pattern for understanding the world'],
      ],
    ],
  },
  {
    subject: 'tle-common',
    title: 'Kitchen measurements and safety',
    levels: [
      [
        ['1 tablespoon', '3 teaspoons'],
        ['1 cup', '16 tablespoons'],
        ['Temperature danger zone', '4°C to 60°C (40°F to 140°F): bacteria grow fastest'],
        ['FIFO', 'First In, First Out: use older stock first'],
        ['Cross-contamination', 'Moving germs from raw food or tools to ready-to-eat food'],
      ],
      [
        ['Sauté', 'Cook quickly in a little hot fat'],
        ['Blanch', 'Boil briefly, then plunge into ice water'],
        ['Mise en place', '“Everything in its place”: prepare tools and ingredients before cooking'],
        ['Dry measuring cup', 'Fill, then level off with a straight edge'],
        ['Liquid measuring cup', 'Read at eye level on a flat surface'],
      ],
    ],
    questions: [
      {
        stem: 'How many teaspoons are in one tablespoon?',
        choices: ['2', '3', '4', '5'],
        answer: 1,
        explanation: '1 tablespoon equals 3 teaspoons.',
      },
      {
        stem: 'Which temperature range is the food “danger zone”?',
        choices: ['0°C to 4°C', '4°C to 60°C', '60°C to 100°C', '−18°C to 0°C'],
        answer: 1,
        explanation: 'Bacteria multiply fastest between 4°C and 60°C (40°F to 140°F).',
      },
    ],
  },
]
