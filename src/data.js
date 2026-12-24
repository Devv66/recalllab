/*
 * Built-in study decks. Every wrong option carries the misconception it
 * usually reveals, and every concept has a differently-worded variant
 * question so a retest checks the idea rather than memory of the wording.
 * Content is study material only; it is not medical advice and it does
 * not assess anyone's cognition or health.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RecallData = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function q(prompt, options, answer, explanation) {
    return { prompt: prompt, options: options, answer: answer, explanation: explanation };
  }
  function opt(text, misconception) {
    return { text: text, misconception: misconception || null };
  }

  var decks = [
    { id: 'memory', name: 'Memory Science', note: 'How learning and forgetting actually work' },
    { id: 'imaging', name: 'Medical Imaging Basics', note: 'Radiography concepts for allied-health students' }
  ];

  var cards = [
    {
      id: 'spacing-effect', deck: 'memory', concept: 'Spacing effect',
      primary: q('You have three hours to learn a topic before an exam next week. Which plan usually produces the best long-term retention?',
        [opt('One three-hour session the night before', 'massed practice feels stronger'),
         opt('Three one-hour sessions spread across the week'),
         opt('Reading the notes repeatedly in one sitting until they feel familiar', 'familiarity mistaken for mastery'),
         opt('Highlighting the textbook for three hours', 'passive review mistaken for study')],
        1, 'Spreading the same total time across days (the spacing effect) beats one massed session for long-term retention, even though massed study often feels more productive.'),
      variant: q('Two students study the same material for the same total time. One crams it into a single evening, the other splits it over four days. A month later, who usually remembers more?',
        [opt('The one who crammed, because the material was fresher', 'massed practice feels stronger'),
         opt('The one who split it over four days'),
         opt('Both remember the same; only total time matters', 'total time is all that matters'),
         opt('Whoever highlighted more of the text', 'passive review mistaken for study')],
        1, 'Distributed practice produces more durable memory than massed practice for the same total study time.')
    },
    {
      id: 'retrieval-practice', deck: 'memory', concept: 'Retrieval practice',
      primary: q('Which activity most strengthens later recall of a concept?',
        [opt('Re-reading the chapter until it looks familiar', 'familiarity mistaken for mastery'),
         opt('Closing the book and trying to recall the idea from memory'),
         opt('Copying the notes out neatly', 'effort mistaken for learning'),
         opt('Watching a video about it at double speed', 'exposure mistaken for learning')],
        1, 'Actively retrieving an answer from memory (the testing effect) strengthens the memory far more than re-exposure, even when retrieval feels harder.'),
      variant: q('A student says: "I read the chapter four times, it all looks familiar, so I know it." What is the flaw?',
        [opt('Four readings are too few; ten would work', 'more exposure fixes it'),
         opt('Familiarity while reading is not the same as being able to recall it unaided'),
         opt('Reading only works in the morning', 'time-of-day superstition'),
         opt('Nothing; familiarity is reliable proof of knowledge', 'familiarity mistaken for mastery')],
        1, 'Recognition and familiarity overestimate learning. Unaided recall is the honest test, and practising it is also what builds the memory.')
    },
    {
      id: 'forgetting-curve', deck: 'memory', concept: 'Forgetting curve',
      primary: q('After learning something new, how does forgetting typically behave over time without review?',
        [opt('Memory stays complete for a week, then drops suddenly', 'cliff-edge forgetting'),
         opt('Forgetting is fastest soon after learning, then slows down'),
         opt('Forgetting happens at a constant rate every day', 'linear forgetting'),
         opt('Once understood, a concept is never forgotten', 'understanding means permanent')],
        1, 'Forgetting follows a decaying curve: the steepest loss is early, which is why the first review should come soon and later reviews can be spaced further apart.'),
      variant: q('Why do spaced-repetition schedules put the first review close to the lesson and later reviews much further apart?',
        [opt('To make the first week feel busy', 'schedule is arbitrary'),
         opt('Because forgetting is fastest at first and slows as the memory stabilises'),
         opt('Because reviews only work in the first week', 'reviews expire'),
         opt('Because the brain deletes old memories every Sunday', 'weekly deletion myth')],
        1, 'Each successful recall stabilises the memory, so the interval before predicted recall drops can grow each time.')
    },
    {
      id: 'interference', deck: 'memory', concept: 'Interference',
      primary: q('You keep mixing up two similar drug names you learned on consecutive days. The most likely cause is:',
        [opt('Your memory capacity is full', 'memory as a fixed-size box'),
         opt('The two similar memories interfere with each other at recall'),
         opt('You did not highlight them in different colours', 'colour-coding superstition'),
         opt('Similar material can never be learned together', 'similarity makes learning impossible')],
        1, 'Similar memories compete during retrieval (interference). Contrasting the two directly and testing them against each other reduces the confusion.'),
      variant: q('What is the best fix when two similar concepts keep getting swapped in your answers?',
        [opt('Study only one of them and drop the other', 'avoidance fixes confusion'),
         opt('Practise telling them apart with side-by-side contrast questions'),
         opt('Read both chapters again from the start', 're-exposure fixes confusion'),
         opt('Wait a month; confusion fades on its own', 'time alone fixes confusion')],
        1, 'Discrimination practice -- questions that force you to choose between the confusable pair -- is what separates the two memories.')
    },
    {
      id: 'chunking', deck: 'memory', concept: 'Chunking',
      primary: q('Why can a chess expert remember a board position far better than a beginner after a five-second look?',
        [opt('Experts have a larger raw memory capacity', 'capacity is fixed and innate'),
         opt('Experts group pieces into meaningful patterns, so fewer chunks carry more information'),
         opt('Experts memorise by photographing the board mentally', 'photographic memory myth'),
         opt('Beginners are not trying hard enough', 'effort explains everything')],
        1, 'Working memory holds only a few chunks, but knowledge lets experts pack more into each chunk. The same principle is why grouping study material into meaningful units helps.'),
      variant: q('Remembering a phone number as three groups instead of ten separate digits works because:',
        [opt('Groups are stored in a different part of the brain', 'separate storage myth'),
         opt('Working memory handles a few meaningful chunks better than many loose items'),
         opt('Digits are easier than letters', 'digit superiority myth'),
         opt('Repeating groups is louder in your head', 'volume myth')],
        1, 'Chunking reduces the number of separate items working memory must hold.')
    },
    {
      id: 'confidence-calibration', deck: 'memory', concept: 'Confidence calibration',
      primary: q('A student feels very confident about an answer. What does research on calibration suggest?',
        [opt('Confidence is a reliable sign the answer is right', 'confidence equals correctness'),
         opt('Confidence and correctness are only loosely linked; confident errors are common'),
         opt('Confident answers are usually wrong', 'confidence means error'),
         opt('Only experts can judge their own confidence', 'calibration cannot improve')],
        1, 'People are often overconfident, especially with familiar-feeling material. Tracking confidence against actual results exposes the gap, which is why this app asks before revealing the answer.'),
      variant: q('Why does this trainer ask for your confidence before showing whether you were right?',
        [opt('To slow you down', 'confidence is a delay tactic'),
         opt('So your confidence can be compared with your real accuracy over time'),
         opt('Confident answers earn more points', 'confidence is scored'),
         opt('It is a personality test', 'confidence measures personality')],
        1, 'Comparing stated confidence with outcomes (calibration) shows where you over-trust guesses, so those concepts get reviewed sooner.')
    },
    {
      id: 'kvp', deck: 'imaging', concept: 'kVp and beam penetration',
      primary: q('Increasing kVp mainly changes the X-ray beam by:',
        [opt('Increasing the number of photons only', 'kVp controls quantity'),
         opt('Increasing photon energy and penetration, and reducing subject contrast'),
         opt('Making the image sharper by reducing focal spot size', 'kVp controls sharpness'),
         opt('Reducing patient dose to zero', 'higher kVp removes dose')],
        1, 'kVp sets photon energy. Higher kVp penetrates more, produces a longer grey scale (lower contrast), and generally allows lower mAs for the same detector exposure.'),
      variant: q('An image has too much contrast (very black and very white, little grey). Raising kVp would:',
        [opt('Increase contrast further', 'kVp raises contrast'),
         opt('Reduce contrast by penetrating more tissue differences'),
         opt('Change nothing; contrast is fixed by the detector', 'contrast is fixed'),
         opt('Only change image size', 'kVp controls magnification')],
        1, 'Higher-energy photons pass through tissues more uniformly, so differences between tissues shrink and contrast falls.')
    },
    {
      id: 'mas', deck: 'imaging', concept: 'mAs and photon quantity',
      primary: q('Doubling mAs while keeping kVp constant will mainly:',
        [opt('Double photon energy', 'mAs controls energy'),
         opt('Double the number of photons and roughly double detector exposure and patient dose'),
         opt('Halve the exposure time automatically', 'mAs sets time'),
         opt('Improve spatial resolution', 'mAs controls sharpness')],
        1, 'mAs (tube current x time) controls photon quantity. More mAs means more photons, more exposure, more dose -- not more energy per photon.'),
      variant: q('An image is too light because the detector received too few photons, but contrast looks right. The direct fix is:',
        [opt('Raise kVp a lot', 'kVp fixes quantity'),
         opt('Increase mAs'),
         opt('Move the patient closer to the tube', 'distance is the first fix'),
         opt('Use a smaller focal spot', 'focal spot fixes exposure')],
        1, 'Photon quantity is set by mAs, so underexposure with correct contrast points to mAs first.')
    },
    {
      id: 'inverse-square', deck: 'imaging', concept: 'Inverse square law',
      primary: q('If the source-to-image distance is doubled and nothing else changes, beam intensity at the detector becomes:',
        [opt('Half', 'linear distance fall-off'),
         opt('One quarter'),
         opt('One eighth', 'cube law confusion'),
         opt('Unchanged; distance does not affect intensity', 'distance does not matter')],
        1, 'Intensity falls with the square of distance: twice the distance means one quarter the intensity, so mAs must rise about fourfold to compensate.'),
      variant: q('A radiographer moves from 100 cm to 200 cm SID and wants the same detector exposure. mAs should be multiplied by about:',
        [opt('2', 'linear distance fall-off'),
         opt('4'),
         opt('8', 'cube law confusion'),
         opt('1; no change needed', 'distance does not matter')],
        1, 'Doubling distance quarters intensity, so four times the mAs restores exposure.')
    },
    {
      id: 'scatter-grid', deck: 'imaging', concept: 'Scatter and grids',
      primary: q('A grid placed between patient and detector improves image contrast mainly by:',
        [opt('Absorbing the primary beam', 'grid absorbs primary beam'),
         opt('Absorbing scattered photons travelling at angles while letting straight primary photons through'),
         opt('Increasing photon energy', 'grid raises energy'),
         opt('Magnifying the image', 'grid magnifies')],
        1, 'Scatter fogs the image and lowers contrast. Grid strips absorb obliquely travelling scatter; the cost is higher required exposure and dose.'),
      variant: q('Why does using a grid usually require increasing exposure factors?',
        [opt('The grid absorbs some useful primary photons as well as scatter'),
         opt('The grid slows the photons down', 'grid slows photons'),
         opt('The grid makes the patient thicker', 'grid adds patient thickness'),
         opt('It does not; grids reduce exposure', 'grid reduces dose')],
        0, 'No grid is perfectly selective: it absorbs part of the primary beam too, so mAs must increase to maintain detector exposure.')
    },
    {
      id: 'focal-spot', deck: 'imaging', concept: 'Focal spot and sharpness',
      primary: q('A smaller focal spot generally produces:',
        [opt('A brighter image', 'focal spot controls brightness'),
         opt('Sharper image detail with less geometric unsharpness'),
         opt('Higher contrast', 'focal spot controls contrast'),
         opt('Less scatter', 'focal spot controls scatter')],
        1, 'Geometric unsharpness (penumbra) grows with focal spot size. A smaller focal spot sharpens edges, at the cost of heat capacity and maximum mA.'),
      variant: q('Edges in an image look blurred even though exposure and contrast are correct. One equipment factor to check is:',
        [opt('Focal spot size and object-to-detector distance'),
         opt('The colour of the collimator light', 'collimator colour matters'),
         opt('Detector brand name', 'brand determines sharpness'),
         opt('Room temperature', 'temperature blurs images')],
        0, 'Geometric unsharpness depends on focal spot size and magnification geometry, not on exposure level.')
    },
    {
      id: 'alara', deck: 'imaging', concept: 'ALARA principle',
      primary: q('ALARA in radiation protection means:',
        [opt('Use the maximum dose that is still legal', 'legal limit is the target'),
         opt('Keep doses as low as reasonably achievable while still getting the diagnostic image'),
         opt('Avoid all imaging whenever possible', 'ALARA means never image'),
         opt('Shielding removes the need for justification', 'shielding replaces justification')],
        1, 'ALARA balances benefit and risk: justify the examination, optimise technique, and keep dose as low as reasonably achievable -- not zero at the cost of a useless image.'),
      variant: q('Repeating an exposure because the first image was underexposed by a large margin is:',
        [opt('Always wrong under ALARA', 'ALARA forbids repeats'),
         opt('Sometimes the ALARA-consistent choice, if the first image cannot answer the clinical question'),
         opt('Required after every examination', 'repeats are routine'),
         opt('Only a problem for the patient, not staff', 'staff dose does not count')],
        1, 'A non-diagnostic image wastes the dose already given. ALARA means optimising so repeats are rare, and repeating when the clinical question remains unanswered.')
    }
  ];

  return { decks: decks, cards: cards };
});
