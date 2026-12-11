import type { LayerDef } from '../../../core/model/types';

export const CV_LAYERS: LayerDef[] = [
  { id: 'cv.chambers', name: 'Heart chambers', description: 'Atria and ventricles', defaultVisible: true },
  { id: 'cv.valves', name: 'Heart valves', description: 'AV and semilunar valves', defaultVisible: true },
  { id: 'cv.septum', name: 'Septum & papillary muscles', defaultVisible: true },
  { id: 'cv.wall', name: 'Heart wall layers (exhibit)', description: 'Shown in the media viewer, not in the body: pericardium → epicardium → myocardium → endocardium', defaultVisible: true },
  { id: 'cv.conduction', name: 'Conduction system', description: 'SA node → AV node → His–Purkinje', defaultVisible: false },
  { id: 'cv.coronary-arteries', name: 'Coronary arteries', defaultVisible: true },
  { id: 'cv.cardiac-veins', name: 'Cardiac veins', defaultVisible: true },
  { id: 'cv.great-vessels', name: 'Great vessels', description: 'Aorta, pulmonary trunk, venae cavae, pulmonary veins', defaultVisible: true },
  { id: 'cv.arteries', name: 'Systemic arteries', defaultVisible: true },
  { id: 'cv.veins', name: 'Systemic veins', defaultVisible: true },
  { id: 'cv.portal', name: 'Hepatic portal system', defaultVisible: true },
  { id: 'cv.flow', name: 'Blood flow', description: 'Animated red (O₂-rich) and blue (O₂-poor) blood', defaultVisible: true },
  { id: 'cv.lungs', name: 'Lungs (context)', description: 'Where the pulmonary circuit exchanges gas', defaultVisible: false },
];
