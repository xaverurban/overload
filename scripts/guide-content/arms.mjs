/** Guide content for biceps, triceps and forearms. Keys are seed ids without the "seed-" prefix. */
const curlCues = [
  'Keep your elbows pinned to your sides.',
  'Lower the weight slowly; don’t let it drop.',
]
const curlMistakes = [
  'Swinging your body to lift the weight.',
  'Letting your elbows drift forward at the top.',
]

export default {
  'bicep-curl-barbell': {
    aliases: ['barbell curl', 'BB curl', 'curl'],
    steps: [
      'Stand holding a barbell with an underhand grip, hands about shoulder width apart.',
      'Keep your elbows close to your sides.',
      'Curl the bar up towards your shoulders.',
      'Lower it slowly until your arms are straight.',
    ],
    cues: curlCues,
    mistakes: curlMistakes,
  },
  'bicep-curl-ez-bar': {
    aliases: ['EZ curl', 'EZ bar curl'],
    steps: [
      'Stand holding an EZ bar on the angled grips, palms facing up.',
      'Keep your elbows at your sides.',
      'Curl the bar up towards your shoulders.',
      'Lower it slowly until your arms are straight.',
    ],
    cues: curlCues,
    mistakes: curlMistakes,
  },
  'bicep-curl-dumbbell': {
    aliases: ['DB curl', 'dumbbell curl', 'curl'],
    steps: [
      'Stand holding a dumbbell in each hand at your sides, palms facing forward.',
      'Keep your elbows close to your body.',
      'Curl both dumbbells up towards your shoulders.',
      'Lower them slowly until your arms are straight.',
    ],
    cues: curlCues,
    mistakes: curlMistakes,
  },
  'alternating-bicep-curl-dumbbell': {
    aliases: ['alternating curl', 'alt DB curl'],
    steps: [
      'Stand holding a dumbbell in each hand at your sides.',
      'Curl one dumbbell up, turning your palm to face your shoulder.',
      'Lower it slowly.',
      'Repeat with the other arm, alternating each rep.',
    ],
  },
  'bicep-curl-cable': {
    aliases: ['cable curl'],
    steps: [
      'Attach a straight bar to a low pulley and stand facing it.',
      'Hold the bar with an underhand grip and your elbows at your sides.',
      'Curl the bar up towards your shoulders.',
      'Lower it slowly until your arms are straight.',
    ],
  },
  'bicep-curl-machine': {
    aliases: ['machine curl'],
    steps: [
      'Adjust the seat so your upper arms rest flat on the pad.',
      'Grip the handles with your palms facing up.',
      'Curl the handles towards your shoulders.',
      'Lower slowly until your arms are almost straight.',
    ],
  },
  'hammer-curl-dumbbell': {
    aliases: ['hammer curl', 'DB hammer curl', 'neutral grip curl'],
    steps: [
      'Stand holding dumbbells at your sides with your palms facing your body.',
      'Keep your elbows close to your sides.',
      'Curl the dumbbells up without turning your wrists.',
      'Lower them slowly.',
    ],
    cues: ['Keep your thumbs pointing up throughout.', 'Keep your upper arms still.'],
    mistakes: ['Swinging the dumbbells up.', 'Cutting the range short at the bottom.'],
  },
  'hammer-curl-cable': {
    aliases: ['rope hammer curl', 'cable hammer curl'],
    steps: [
      'Attach a rope to a low pulley and hold the ends with your palms facing each other.',
      'Stand tall with your elbows at your sides.',
      'Curl the rope up towards your shoulders.',
      'Lower it slowly.',
    ],
  },
  'concentration-curl-dumbbell': {
    aliases: ['concentration curl'],
    steps: [
      'Sit on a bench with your legs apart and hold a dumbbell in one hand.',
      'Rest the back of your upper arm against your inner thigh.',
      'Curl the dumbbell towards your shoulder.',
      'Lower it slowly, then switch arms.',
    ],
  },
  'incline-curl-dumbbell': {
    aliases: ['incline DB curl'],
    steps: [
      'Sit back on an incline bench (about 45–60 degrees) holding a dumbbell in each hand.',
      'Let your arms hang straight down behind your body.',
      'Curl the dumbbells up while keeping your upper arms still.',
      'Lower them slowly to a full stretch.',
    ],
  },
  'drag-curl-barbell': {
    aliases: ['drag curl'],
    steps: [
      'Stand holding a barbell with an underhand grip at shoulder width.',
      'Curl the bar up while drawing your elbows back, so the bar stays close to your body.',
      'Stop when the bar reaches your lower chest.',
      'Lower it slowly along the same path.',
    ],
  },
  'overhead-cable-curl': {
    aliases: ['high cable curl'],
    steps: [
      'Set both pulleys at shoulder height or higher and stand in the middle.',
      'Hold a handle in each hand with your arms out to the sides, palms up.',
      'Curl the handles towards your head, keeping your upper arms still.',
      'Return slowly to straight arms.',
    ],
  },
  'preacher-curl-barbell': {
    aliases: ['preacher curl', 'EZ preacher'],
    steps: [
      'Sit at a preacher bench with the backs of your upper arms flat on the pad.',
      'Hold the bar with an underhand grip.',
      'Curl the bar up towards your shoulders.',
      'Lower it slowly until your arms are almost straight.',
    ],
    cues: ['Keep your upper arms flat on the pad.', 'Control the bottom of the rep.'],
    mistakes: [
      'Dropping quickly into a locked-out elbow at the bottom.',
      'Lifting your elbows off the pad.',
    ],
  },
  'preacher-curl-dumbbell': {
    aliases: ['DB preacher curl'],
    steps: [
      'Rest the back of one upper arm on a preacher pad, holding a dumbbell.',
      'Curl the dumbbell towards your shoulder.',
      'Lower it slowly until your arm is almost straight.',
      'Switch arms after your reps.',
    ],
  },
  'preacher-curl-cable': {
    aliases: ['cable preacher curl'],
    steps: [
      'Place a preacher bench in front of a low pulley with a bar attached.',
      'Rest your upper arms on the pad and hold the bar underhand.',
      'Curl the bar up towards your shoulders.',
      'Lower it slowly.',
    ],
  },
  'preacher-curl-machine': {
    aliases: ['machine preacher curl'],
    steps: [
      'Adjust the seat so your upper arms rest flat on the pad.',
      'Grip the handles with your palms up.',
      'Curl the handles up.',
      'Lower them slowly until your arms are almost straight.',
    ],
  },
  'spider-curl': {
    aliases: ['spider curl'],
    steps: [
      'Lie face down on an incline bench with your arms hanging straight down.',
      'Hold an EZ bar or dumbbells with an underhand grip.',
      'Curl the weight up, keeping your upper arms vertical.',
      'Lower it slowly.',
    ],
  },
  'reverse-curl-barbell': {
    aliases: ['reverse curl'],
    steps: [
      'Stand holding a barbell with an overhand grip, hands about shoulder width apart.',
      'Keep your elbows at your sides.',
      'Curl the bar up towards your shoulders.',
      'Lower it slowly.',
    ],
  },
  'zottman-curl': {
    aliases: ['zottman'],
    steps: [
      'Stand holding dumbbells at your sides with your palms facing forward.',
      'Curl them up to your shoulders.',
      'At the top, turn your palms to face down.',
      'Lower slowly with palms down, then turn them back up at the bottom.',
    ],
  },
  'triceps-pushdown-rope': {
    aliases: ['rope pushdown', 'tricep pushdown', 'rope pressdown'],
    steps: [
      'Attach a rope to a high pulley and hold the ends with your palms facing each other.',
      'Stand tall with your elbows tucked at your sides.',
      'Push the rope down until your arms are straight, spreading the ends apart.',
      'Let it rise slowly until your forearms are about parallel to the floor.',
    ],
    cues: ['Keep your elbows fixed at your sides.', 'Squeeze your triceps at the bottom.'],
    mistakes: [
      'Letting your elbows flare or move forward.',
      'Leaning over the rope to push with your bodyweight.',
    ],
  },
  'triceps-pushdown-bar': {
    aliases: ['bar pushdown', 'tricep pushdown', 'straight bar pushdown'],
    steps: [
      'Attach a straight bar to a high pulley and grip it overhand at shoulder width.',
      'Tuck your elbows at your sides.',
      'Push the bar down until your arms are straight.',
      'Let it rise slowly to about chest height.',
    ],
    cues: ['Keep your elbows pinned to your sides.', 'Move only at the elbows.'],
    mistakes: [
      'Using your shoulders and body weight to push.',
      'Letting the bar rise too high between reps.',
    ],
  },
  'triceps-pushdown-v-bar': {
    aliases: ['v bar pushdown'],
    steps: [
      'Attach a V-bar to a high pulley and grip it overhand.',
      'Tuck your elbows at your sides.',
      'Push the bar down until your arms are straight.',
      'Let it rise slowly.',
    ],
  },
  'reverse-grip-triceps-pushdown': {
    aliases: ['underhand pushdown'],
    steps: [
      'Attach a straight bar to a high pulley and grip it underhand.',
      'Tuck your elbows at your sides.',
      'Push the bar down until your arms are straight.',
      'Let it rise slowly.',
    ],
  },
  'single-arm-triceps-pushdown': {
    aliases: ['one arm pushdown'],
    steps: [
      'Attach a single handle to a high pulley.',
      'Hold it in one hand with your elbow tucked at your side.',
      'Push down until your arm is straight.',
      'Return slowly, then switch arms.',
    ],
  },
  'overhead-triceps-extension-cable': {
    aliases: ['overhead cable extension', 'rope overhead extension'],
    steps: [
      'Attach a rope to a pulley and face away from it, holding the rope behind your head.',
      'Step forward into a split stance with your elbows pointing forward.',
      'Extend your arms until they are straight over your head.',
      'Bend your elbows slowly to return.',
    ],
    cues: [
      'Keep your elbows pointing forward and close to your head.',
      'Get a full stretch at the bottom.',
    ],
    mistakes: ['Flaring your elbows wide.', 'Arching your lower back to finish the rep.'],
  },
  'overhead-triceps-extension-dumbbell': {
    aliases: ['DB overhead extension', 'french press'],
    steps: [
      'Sit or stand holding one dumbbell with both hands above your head.',
      'Keep your upper arms close to your head.',
      'Lower the dumbbell behind your head by bending your elbows.',
      'Extend your arms to lift it back up.',
    ],
    cues: ['Keep your elbows pointing up.', 'Brace your core to stop your back arching.'],
    mistakes: [
      'Letting your elbows drift out wide.',
      'Using a weight that forces a shortened range.',
    ],
  },
  'skull-crusher-ez-bar': {
    aliases: ['skull crusher', 'lying triceps extension', 'skullcrusher'],
    steps: [
      'Lie on a flat bench holding an EZ bar over your chest with straight arms.',
      'Keep your upper arms still and angled slightly back.',
      'Bend your elbows to lower the bar towards your forehead.',
      'Extend your arms to press it back up.',
    ],
    cues: ['Only your forearms should move.', 'Lower slowly and under control.'],
    mistakes: [
      'Letting your elbows flare out.',
      'Turning it into a press by moving your upper arms.',
    ],
  },
  'skull-crusher-dumbbell': {
    aliases: ['DB skull crusher', 'dumbbell lying extension'],
    steps: [
      'Lie on a flat bench with a dumbbell in each hand above your chest, palms facing in.',
      'Bend your elbows to lower the dumbbells beside your head.',
      'Keep your upper arms still.',
      'Extend your arms to lift them back up.',
    ],
  },
  'jm-press-barbell': {
    aliases: ['JM press'],
    steps: [
      'Lie on a flat bench and hold the bar with a close grip over your chest.',
      'Lower the bar towards your upper chest by bending your elbows and letting them move slightly forward.',
      'Stop a few centimetres above your chest.',
      'Press back up to straight arms.',
    ],
  },
  'close-grip-bench-press-barbell': {
    aliases: ['CGBP', 'close grip bench'],
    steps: [
      'Lie on a flat bench and grip the bar about shoulder width apart.',
      'Unrack it and hold it over your chest.',
      'Lower it to your lower chest, keeping your elbows close to your body.',
      'Press back up until your arms are straight.',
    ],
    cues: ['Keep your elbows tucked.', 'Keep your wrists stacked over your elbows.'],
    mistakes: ['Gripping so narrowly that your wrists bend.', 'Flaring your elbows out.'],
  },
  'close-grip-push-up': {
    aliases: ['diamond push up', 'narrow push up'],
    steps: [
      'Start in a high plank with your hands close together under your chest.',
      'Keep your body straight from head to heels.',
      'Lower your chest towards your hands, keeping your elbows close.',
      'Push back up to straight arms.',
    ],
  },
  'triceps-dip': {
    aliases: ['dips', 'tricep dip'],
    steps: [
      'Hold yourself up on parallel bars with straight arms.',
      'Keep your torso upright.',
      'Bend your elbows to lower yourself until your upper arms are about parallel to the floor.',
      'Push back up to straight arms.',
    ],
    cues: ['Stay upright to keep the work on the triceps.', 'Keep your shoulders down.'],
    mistakes: ['Dropping too deep and straining the shoulders.', 'Swinging your legs.'],
  },
  'bench-dip': {
    aliases: ['bench dips'],
    steps: [
      'Sit on the edge of a bench with your hands beside your hips.',
      'Slide your hips off the bench with your legs out in front.',
      'Bend your elbows to lower your hips towards the floor.',
      'Push back up until your arms are straight.',
    ],
  },
  'seated-dip-machine': {
    aliases: ['dip machine'],
    steps: [
      'Adjust the seat and sit with your back against the pad.',
      'Grip the handles beside your body.',
      'Push the handles down until your arms are straight.',
      'Let them rise slowly.',
    ],
  },
  'triceps-extension-machine': {
    aliases: ['machine triceps extension'],
    steps: [
      'Adjust the seat so your elbows line up with the machine’s pivot.',
      'Rest your upper arms on the pad and grip the handles.',
      'Extend your arms until they are straight.',
      'Return slowly.',
    ],
  },
  'triceps-kickback-dumbbell': {
    aliases: ['kickback', 'DB kickback'],
    steps: [
      'Hinge forward with a flat back, holding a dumbbell in one or both hands.',
      'Raise your upper arm so it is parallel with your body, elbow bent.',
      'Straighten your arm behind you.',
      'Bend your elbow slowly to return.',
    ],
  },
  'wrist-curl-barbell': {
    aliases: ['wrist curl'],
    steps: [
      'Sit with your forearms on your thighs or a bench, palms facing up, holding a barbell.',
      'Let your wrists hang over the edge.',
      'Curl your wrists up as far as you can.',
      'Lower slowly.',
    ],
  },
  'reverse-wrist-curl-barbell': {
    aliases: ['reverse wrist curl'],
    steps: [
      'Sit with your forearms on your thighs or a bench, palms facing down, holding a barbell.',
      'Let your wrists hang over the edge.',
      'Lift the backs of your hands up as far as you can.',
      'Lower slowly.',
    ],
  },
  'wrist-roller': {
    aliases: ['forearm roller'],
    steps: [
      'Hold a wrist roller at arm’s length in front of you with the weight hanging below.',
      'Roll the handle with your wrists to wind the weight up.',
      'Once the weight reaches the handle, unroll it slowly.',
      'Keep your arms straight throughout.',
    ],
  },
  'farmers-walk': {
    aliases: ['farmer carry', 'farmers carry', 'loaded carry'],
    steps: [
      'Pick up a heavy dumbbell or handle in each hand.',
      'Stand tall with your shoulders back and core braced.',
      'Walk with short, controlled steps for a set distance or time.',
      'Set the weights down by bending your knees, keeping your back flat.',
    ],
  },
}
