import type { ModuleContent } from '../../../core/model/types';
import { CV_LAYERS } from './layers';
import { CV_STRUCTURES } from './structures';

export const CARDIOVASCULAR: ModuleContent = {
  id: 'cv',
  name: 'Cardiovascular system',
  tagline: 'Heart, great vessels & circulation',
  color: '#d7263d',
  overview: `The cardiovascular system is a closed circuit of two pumps in series. The right heart sends O₂-poor blood through the low-pressure pulmonary circulation; the left heart sends O₂-rich blood through the high-pressure systemic circulation.

Colour convention: red = oxygenated, blue = deoxygenated, purple = hepatic portal system. Remember that the pulmonary arteries carry blue blood and the pulmonary veins red — arteries and veins are defined by direction relative to the heart, not by oxygen content.`,
  layers: CV_LAYERS,
  structures: CV_STRUCTURES,
  views: [
    { id: 'body', name: 'Full body', position: [0, 0.15, 3.1], target: [0, 0.05, 0] },
    { id: 'heart-anterior', name: 'Heart — anterior', position: [0.12, 0.53, 0.62], target: [0.015, 0.47, 0.03] },
    { id: 'heart-posterior', name: 'Heart — posterior', position: [-0.05, 0.55, -0.6], target: [0.015, 0.47, 0.01] },
    { id: 'heart-inferior', name: 'Heart — inferior', position: [0.05, 0.05, 0.35], target: [0.02, 0.45, 0.03] },
    { id: 'mediastinum', name: 'Great vessels', position: [0.1, 0.6, 0.75], target: [0.005, 0.54, 0.01] },
    { id: 'abdomen', name: 'Abdomen', position: [0.15, 0.3, 0.9], target: [0, 0.3, 0.01] },
  ],
  tours: [
    {
      id: 'drop-of-blood',
      name: 'Follow a drop of blood',
      description: 'One complete loop: systemic veins → right heart → lungs → left heart → aorta.',
      steps: [
        { title: 'Return from the body', text: 'O₂-poor blood from the head and arms returns through the superior vena cava; from the lower body through the inferior vena cava.', focus: 'cv.svc', view: 'mediastinum' },
        { title: 'Right atrium', text: 'Both venae cavae and the coronary sinus empty into the right atrium.', focus: 'cv.right-atrium', view: 'heart-anterior' },
        { title: 'Tricuspid valve', text: 'In ventricular diastole the tricuspid valve opens and blood fills the right ventricle (mostly passively; the atrial kick adds the last ~20%).', focus: 'cv.tricuspid-valve' },
        { title: 'Right ventricle', text: 'The RV contracts; the tricuspid closes (S1) and the pulmonary valve opens.', focus: 'cv.right-ventricle' },
        { title: 'Pulmonary valve & trunk', text: 'Blood is ejected into the pulmonary trunk — an artery carrying O₂-poor blood.', focus: 'cv.pulmonary-trunk' },
        { title: 'Pulmonary arteries → lungs', text: 'The right and left pulmonary arteries carry blood to the lungs, where it releases CO₂ and picks up O₂ in the alveolar capillaries.', focus: 'cv.lungs', showLayers: ['cv.lungs'] },
        { title: 'Pulmonary veins', text: 'Four pulmonary veins return O₂-rich blood to the left atrium — veins carrying red blood.', focus: 'cv.pulmonary-veins', view: 'heart-posterior' },
        { title: 'Left atrium → mitral valve', text: 'The left atrium delivers blood through the mitral valve into the left ventricle.', focus: 'cv.mitral-valve' },
        { title: 'Left ventricle', text: 'The thick-walled LV generates ~120 mmHg to eject about 70 mL per beat.', focus: 'cv.left-ventricle', view: 'heart-anterior' },
        { title: 'Aortic valve → aorta', text: 'Blood passes the aortic valve into the ascending aorta. The coronary arteries branch off immediately, from the aortic sinuses.', focus: 'cv.ascending-aorta' },
        { title: 'Aortic arch & beyond', text: 'The arch sends branches to the head and arms; the descending aorta supplies the trunk and legs — completing the loop back to the capillaries and veins.', focus: 'cv.aortic-arch', view: 'body' },
      ],
    },
    {
      id: 'coronaries',
      name: 'Coronary circulation',
      description: 'How the heart supplies itself.',
      steps: [
        { title: 'Origins', text: 'Both coronary arteries arise from the aortic sinuses just above the aortic valve and fill mainly during diastole.', focus: 'cv.ascending-aorta', view: 'heart-anterior' },
        { title: 'Left main → LAD', text: 'The LAD runs down the anterior interventricular groove: anterior LV, anterior septum, apex. Most commonly occluded.', focus: 'cv.lad' },
        { title: 'Circumflex', text: 'The circumflex wraps around the left AV groove to the lateral and posterior LV.', focus: 'cv.circumflex' },
        { title: 'Right coronary artery', text: 'The RCA runs in the right AV groove, supplying the RV and usually the SA and AV nodes.', focus: 'cv.rca' },
        { title: 'Posterior descending artery', text: 'Whichever artery gives the PDA defines dominance (RCA in ~85%).', focus: 'cv.pda', view: 'heart-inferior' },
        { title: 'Venous return', text: 'Cardiac veins drain into the coronary sinus, which opens into the right atrium.', focus: 'cv.coronary-sinus', view: 'heart-posterior' },
      ],
    },
    {
      id: 'conduction',
      name: 'Electrical conduction',
      description: 'From the SA node to the Purkinje fibres.',
      steps: [
        { title: 'SA node', text: 'The pacemaker fires spontaneously, starting the P wave.', focus: 'cv.sa-node', view: 'heart-anterior', showLayers: ['cv.conduction'] },
        { title: 'AV node', text: 'Conduction slows here (~0.1 s, the PR segment) so the atria finish emptying.', focus: 'cv.av-node' },
        { title: 'Bundle of His', text: 'The only electrical bridge through the fibrous skeleton.', focus: 'cv.bundle-of-his' },
        { title: 'Bundle branches & Purkinje', text: 'Fast conduction down the septum and through the ventricles gives a coordinated apex-to-base contraction — the QRS complex.', focus: 'cv.bundle-branches' },
      ],
    },
  ],
  media: [
    {
      id: 'cv.media.heart-wall',
      kind: 'scene3d',
      sceneId: 'cv.heart-wall',
      title: 'Layers of the heart wall',
      caption:
        'Magnified section of the left-ventricular wall, from the fibrous pericardium to the endocardium. Click a layer for notes; separate the layers with the slider. Thicknesses exaggerated (real LV wall ≈ 1 cm).',
      structures: [
        'cv.heart',
        'cv.left-ventricle',
        'cv.right-ventricle',
        'cv.heart-wall',
        'cv.fibrous-pericardium',
        'cv.parietal-pericardium',
        'cv.pericardial-cavity',
        'cv.epicardium',
        'cv.myocardium',
        'cv.endocardium',
        'cv.lad',
      ],
      related: ['cv.media.valves-chambers'],
    },
    {
      id: 'cv.media.valves-chambers',
      kind: 'scene3d',
      sceneId: 'cv.valves-chambers',
      title: 'Valves & chambers (exploded)',
      caption:
        'The valve plane — fibrous skeleton with the pulmonary, aortic, tricuspid and mitral valves — lifted off the opened ventricles. Chordae tendineae stretch to the papillary muscles. Switch between diastole and systole, or animate the heartbeat.',
      structures: [
        'cv.heart',
        'cv.tricuspid-valve',
        'cv.pulmonary-valve',
        'cv.mitral-valve',
        'cv.aortic-valve',
        'cv.chordae-tendineae',
        'cv.papillary-muscles',
        'cv.cardiac-skeleton',
        'cv.left-ventricle',
        'cv.right-ventricle',
        'cv.endocardium',
      ],
      related: ['cv.media.heart-wall'],
    },
  ],
  questions: [
    {
      prompt: 'During which phase of the cardiac cycle are all four valves closed while ventricular pressure rises?',
      choices: ['Isovolumetric contraction', 'Rapid ejection', 'Isovolumetric relaxation', 'Atrial systole'],
      answerIndex: 0,
      explanation: 'Isovolumetric contraction: AV valves have closed (S1) but pressure has not yet exceeded aortic pressure.',
    },
    {
      prompt: 'Which vessels carry oxygenated blood to the heart?',
      choices: ['Pulmonary veins', 'Pulmonary arteries', 'Venae cavae', 'Coronary sinus'],
      answerIndex: 0,
      explanation: 'Pulmonary veins return oxygenated blood from the lungs to the left atrium.',
    },
    {
      prompt: 'The second heart sound (S2) is caused by…',
      choices: ['Closure of the aortic and pulmonary valves', 'Closure of the mitral and tricuspid valves', 'Rapid ventricular filling', 'Atrial contraction'],
      answerIndex: 0,
      explanation: 'S2 = semilunar valve closure at the start of isovolumetric relaxation (A2 then P2).',
    },
    {
      prompt: 'Which phase shortens most as heart rate increases?',
      choices: ['Diastasis (reduced filling)', 'Isovolumetric contraction', 'Rapid ejection', 'Atrial systole'],
      answerIndex: 0,
      explanation: 'Diastole — particularly diastasis — absorbs most of the shortening, limiting filling and coronary perfusion in tachycardia.',
    },
    {
      prompt: 'An inferior MI with bradycardia most likely involves which artery?',
      choices: ['Right coronary artery', 'Left anterior descending', 'Left circumflex', 'Left main'],
      answerIndex: 0,
      explanation: 'The RCA usually supplies the inferior wall (via the PDA) and the AV node.',
    },
    {
      prompt: 'The dicrotic notch on the aortic pressure curve marks…',
      choices: ['Aortic valve closure', 'Aortic valve opening', 'Mitral valve opening', 'Peak ejection'],
      answerIndex: 0,
      explanation: 'Brief backflow as the aortic valve snaps shut produces the incisura.',
    },
  ],
};
