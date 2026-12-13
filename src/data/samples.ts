import type { Difficulty } from '../lib/db'

export interface SampleQuestion {
  subject: string
  stem: string
  choices: [string, string, string, string]
  answer: number
  explanation: string
  difficulty: Difficulty
  lesson?: string
}

export interface SampleLesson {
  subject: string
  title: string
  body: string
  terms: [string, string][]
}

export const SAMPLE_LESSONS: SampleLesson[] = [
  {
    subject: 'rizal',
    title: 'The Rizal Law (RA 1425)',
    body: `Republic Act No. 1425 (RA 1425), known as the Rizal Law, was signed in 1956. It requires all public and private schools, colleges and universities to include courses on the life, works and writings of José Rizal, especially his novels Noli Me Tangere and El Filibusterismo.

The law was sponsored by Senator Claro M. Recto and Senator Jose P. Laurel. Its aim is to rededicate the youth to the ideals of freedom and nationalism for which Rizal and other heroes lived and died.

Rizal dedicated El Filibusterismo to GOMBURZA, the three priests Mariano Gomez, Jose Burgos and Jacinto Zamora, who were executed in 1872.`,
    terms: [
      ['RA 1425', 'The Rizal Law (1956): requires courses on Rizal’s life, works and writings in all schools'],
      ['Claro M. Recto', 'Senator who sponsored the Rizal Bill in the Senate'],
      ['GOMBURZA', 'Fathers Gomez, Burgos and Zamora, executed in 1872; El Filibusterismo is dedicated to them'],
    ],
  },
  {
    subject: 'fil',
    title: 'Mga Bahagi ng Pananalita',
    body: `Ang pangngalan ay salitang tumutukoy sa ngalan ng tao, bagay, hayop, lugar o pangyayari. Ang panghalip ay salitang ipinapalit sa pangngalan.

Ang pandiwa ay salitang nagsasaad ng kilos o galaw. Ang pang-uri ay naglalarawan sa pangngalan o panghalip, samantalang ang pang-abay ay naglalarawan sa pandiwa, pang-uri o kapwa pang-abay.

Ayon sa Saligang Batas ng 1987, ang wikang pambansa ng Pilipinas ay Filipino.`,
    terms: [
      ['pangngalan', 'Ngalan ng tao, bagay, hayop, lugar o pangyayari'],
      ['pandiwa', 'Salitang nagsasaad ng kilos o galaw'],
      ['pang-uri', 'Naglalarawan sa pangngalan o panghalip'],
      ['pang-abay', 'Naglalarawan sa pandiwa, pang-uri o kapwa pang-abay'],
    ],
  },
  {
    subject: 'curr',
    title: 'Bloom’s Revised Taxonomy',
    body: `Anderson and Krathwohl revised Bloom’s taxonomy in 2001. The cognitive domain now runs from the lowest to the highest level: Remembering, Understanding, Applying, Analyzing, Evaluating and Creating.

The levels are written as verbs because they describe what the learner does. Creating, the highest level, means putting elements together to form a new, coherent whole or an original product.

When writing objectives, match the verb to the level: "list" for Remembering, "compare" for Analyzing, "design" for Creating.`,
    terms: [
      ['Remembering', 'Lowest level: recall facts and basic concepts'],
      ['Analyzing', 'Break material into parts and see how they relate'],
      ['Creating', 'Highest level: produce new or original work'],
    ],
  },
]

/** Two sample questions per subject so every exam type works from day one. */
export const SAMPLE_QUESTIONS: SampleQuestion[] = [
  // General Education
  { subject: 'eng', stem: 'Which sentence shows correct subject-verb agreement?', choices: ['Neither the teacher nor the students was late.', 'Neither the teacher nor the students were late.', 'Neither the teacher nor the students is late.', 'Neither the teacher nor the students has been late.'], answer: 1, explanation: 'With "neither…nor", the verb agrees with the nearer subject. "Students" is plural, so the verb is "were".', difficulty: 'moderate' },
  { subject: 'eng', stem: 'What is the main purpose of an informative speech?', choices: ['To change the audience’s beliefs', 'To entertain the audience', 'To increase the audience’s understanding of a topic', 'To honor a person or occasion'], answer: 2, explanation: 'Informative speeches explain or describe; changing beliefs is the goal of persuasive speech.', difficulty: 'easy' },
  { subject: 'fil', stem: 'Ano ang tawag sa salitang naglalarawan sa pangngalan o panghalip?', choices: ['Pandiwa', 'Pang-abay', 'Pang-uri', 'Pangatnig'], answer: 2, explanation: 'Ang pang-uri ay naglalarawan sa pangngalan o panghalip.', difficulty: 'easy', lesson: 'Mga Bahagi ng Pananalita' },
  { subject: 'fil', stem: 'Ayon sa Saligang Batas ng 1987, ano ang wikang pambansa ng Pilipinas?', choices: ['Tagalog', 'Pilipino', 'Filipino', 'Ingles'], answer: 2, explanation: 'Artikulo XIV, Seksyon 6: "Ang wikang pambansa ng Pilipinas ay Filipino."', difficulty: 'easy', lesson: 'Mga Bahagi ng Pananalita' },
  { subject: 'hist', stem: 'Who wrote the primary account of Magellan’s voyage and arrival in the Philippines in 1521?', choices: ['Antonio Pigafetta', 'Miguel López de Legazpi', 'Ferdinand Blumentritt', 'Antonio de Morga'], answer: 0, explanation: 'Pigafetta, Magellan’s chronicler, wrote the "First Voyage Around the World", a key primary source.', difficulty: 'moderate' },
  { subject: 'hist', stem: 'Which secret society started the Philippine Revolution in August 1896?', choices: ['La Liga Filipina', 'Katipunan', 'Propaganda Movement', 'Hukbalahap'], answer: 1, explanation: 'The Katipunan, led by Andres Bonifacio, launched the revolution with the Cry of Pugad Lawin.', difficulty: 'easy' },
  { subject: 'rizal', stem: 'Which law requires the teaching of Rizal’s life, works and writings in all schools?', choices: ['RA 1425', 'RA 7836', 'RA 4670', 'RA 10533'], answer: 0, explanation: 'RA 1425, the Rizal Law of 1956.', difficulty: 'easy', lesson: 'The Rizal Law (RA 1425)' },
  { subject: 'rizal', stem: 'To whom did Rizal dedicate El Filibusterismo?', choices: ['The Filipino youth', 'GOMBURZA', 'His mother, Teodora Alonso', 'Ferdinand Blumentritt'], answer: 1, explanation: 'El Filibusterismo is dedicated to the three martyr priests Gomez, Burgos and Zamora.', difficulty: 'moderate', lesson: 'The Rizal Law (RA 1425)' },
  { subject: 'cw', stem: 'Which term describes the growing interconnection of economies, cultures and peoples across the world?', choices: ['Nationalism', 'Globalization', 'Regionalism', 'Protectionism'], answer: 1, explanation: 'Globalization is the worldwide flow of goods, people, ideas and capital.', difficulty: 'easy' },
  { subject: 'cw', stem: 'The Philippines is a founding member of which regional organization established in 1967?', choices: ['APEC', 'ASEAN', 'European Union', 'SAARC'], answer: 1, explanation: 'ASEAN was founded through the Bangkok Declaration of 1967.', difficulty: 'easy' },
  { subject: 'art', stem: 'Which element of art refers to the lightness or darkness of a color?', choices: ['Hue', 'Value', 'Intensity', 'Texture'], answer: 1, explanation: 'Value is lightness or darkness; hue is the color name; intensity is its brightness or dullness.', difficulty: 'moderate' },
  { subject: 'art', stem: 'Which Filipino painter created the "Spoliarium"?', choices: ['Fernando Amorsolo', 'Juan Luna', 'Félix Resurrección Hidalgo', 'Botong Francisco'], answer: 1, explanation: 'Juan Luna won a gold medal for the Spoliarium in Madrid in 1884.', difficulty: 'easy' },
  { subject: 'sci', stem: 'Which process do plants use to turn light energy into chemical energy?', choices: ['Respiration', 'Transpiration', 'Photosynthesis', 'Fermentation'], answer: 2, explanation: 'Photosynthesis converts light energy, water and carbon dioxide into glucose and oxygen.', difficulty: 'easy' },
  { subject: 'sci', stem: 'Who proposed the heliocentric model, placing the Sun at the center of the solar system?', choices: ['Ptolemy', 'Aristotle', 'Nicolaus Copernicus', 'Isaac Newton'], answer: 2, explanation: 'Copernicus published the heliocentric model in 1543; Ptolemy’s model was geocentric.', difficulty: 'moderate' },
  { subject: 'math', stem: 'What is 15% of 240?', choices: ['24', '32', '36', '40'], answer: 2, explanation: '0.15 × 240 = 36.', difficulty: 'easy' },
  { subject: 'math', stem: 'If 3x − 7 = 11, what is x?', choices: ['4', '5', '6', '7'], answer: 2, explanation: '3x = 18, so x = 6.', difficulty: 'easy' },
  { subject: 'eth', stem: 'Which ethical theory judges an act right if it brings the greatest happiness to the greatest number?', choices: ['Deontology', 'Utilitarianism', 'Virtue ethics', 'Natural law'], answer: 1, explanation: 'Utilitarianism (Bentham, Mill) judges acts by their consequences for overall happiness.', difficulty: 'moderate' },
  { subject: 'eth', stem: 'Kant’s categorical imperative is a central idea of which approach to ethics?', choices: ['Utilitarianism', 'Deontology', 'Ethical egoism', 'Cultural relativism'], answer: 1, explanation: 'Kant’s duty-based ethics is deontological: some acts are right or wrong regardless of results.', difficulty: 'difficult' },
  { subject: 'self', stem: 'Who said, "The unexamined life is not worth living"?', choices: ['Plato', 'Socrates', 'Aristotle', 'Descartes'], answer: 1, explanation: 'Socrates, at his trial, as recorded by Plato in the Apology.', difficulty: 'easy' },
  { subject: 'self', stem: 'In Freud’s theory, which part of personality operates on the pleasure principle?', choices: ['Ego', 'Superego', 'Id', 'Persona'], answer: 2, explanation: 'The id seeks immediate pleasure; the ego follows the reality principle; the superego is conscience.', difficulty: 'moderate' },
  // Professional Education
  { subject: 'prof', stem: 'RA 7836 is also known as the:', choices: ['Magna Carta for Public School Teachers', 'Philippine Teachers Professionalization Act of 1994', 'Enhanced Basic Education Act of 2013', 'Education Act of 1982'], answer: 1, explanation: 'RA 7836 created the Board for Professional Teachers and the licensure exam.', difficulty: 'easy' },
  { subject: 'prof', stem: 'Which law is the Magna Carta for Public School Teachers?', choices: ['RA 4670', 'RA 7836', 'RA 9155', 'RA 10533'], answer: 0, explanation: 'RA 4670 (1966) sets the rights and welfare of public school teachers.', difficulty: 'moderate' },
  { subject: 'curr', stem: 'In Bloom’s revised taxonomy, which is the highest level of the cognitive domain?', choices: ['Evaluating', 'Analyzing', 'Creating', 'Applying'], answer: 2, explanation: 'The 2001 revision placed Creating above Evaluating.', difficulty: 'moderate', lesson: 'Bloom’s Revised Taxonomy' },
  { subject: 'curr', stem: 'In Edgar Dale’s Cone of Experience, what is at the base, the most concrete level?', choices: ['Verbal symbols', 'Demonstrations', 'Direct, purposeful experiences', 'Motion pictures'], answer: 2, explanation: 'The cone runs from direct, purposeful experiences (concrete) up to verbal symbols (abstract).', difficulty: 'moderate' },
  { subject: 'learn', stem: 'A child can reason logically about concrete objects but not yet abstractly. Which Piaget stage is this?', choices: ['Sensorimotor', 'Preoperational', 'Concrete operational', 'Formal operational'], answer: 2, explanation: 'Concrete operational (about 7 to 11 years): logical thinking tied to concrete situations.', difficulty: 'moderate' },
  { subject: 'learn', stem: 'Vygotsky’s zone of proximal development refers to:', choices: ['What a learner already masters alone', 'What a learner can do with guidance but not yet alone', 'The learner’s fixed intelligence level', 'The stage after formal operations'], answer: 1, explanation: 'The ZPD is the gap between independent performance and what is possible with support (scaffolding).', difficulty: 'easy' },
  { subject: 'assess', stem: 'Which assessment is given during instruction to monitor learning and give feedback?', choices: ['Diagnostic', 'Formative', 'Summative', 'Placement'], answer: 1, explanation: 'Formative assessment happens during learning; summative comes at the end.', difficulty: 'easy' },
  { subject: 'assess', stem: 'A test that gives consistent results across repeated administrations is:', choices: ['Valid', 'Reliable', 'Objective', 'Practical'], answer: 1, explanation: 'Reliability is consistency; validity is measuring what the test intends to measure.', difficulty: 'moderate' },
  { subject: 'field', stem: 'During teaching internship, the in-service teacher who guides the pre-service teacher in class is the:', choices: ['Principal', 'Cooperating teacher', 'Field study coordinator', 'Department head'], answer: 1, explanation: 'The cooperating teacher mentors the intern in the actual classroom.', difficulty: 'easy' },
  { subject: 'field', stem: 'Field Study courses in teacher education mainly aim to:', choices: ['Replace the teaching internship', 'Give observation and participation experiences in real schools', 'Train students to write research papers', 'Prepare students for administrative work'], answer: 1, explanation: 'Field Study builds experience through observation and participation before full internship.', difficulty: 'easy' },
]
