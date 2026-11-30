import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/inter/index.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/header.css';
import './styles/hero.css';
import './styles/wrap.css';
import './styles/road.css';
import './styles/gallery.css';
import './styles/event.css';
import './styles/store.css';
import './styles/closing.css';
import './styles/consent.css';
import './styles/theme.css';
import './styles/a11y.css';

import { initSmoothScroll, ScrollTrigger } from './lib/motion';
import { initHeader } from './components/header';
import { initA11y } from './components/a11y';
import { initHero } from './scenes/hero';
import { initWrap } from './scenes/wrap';
import { initRoad } from './scenes/road';
import { initGallery } from './scenes/gallery';
import { initEvent } from './scenes/event';
import { initStore } from './scenes/store';
import { initClosing } from './scenes/closing';
import { initSpeedo } from './lib/speedo';
import { initAnalytics } from './lib/analytics';
import { initConsent } from './lib/consent';

initSmoothScroll();
initHeader();
initA11y();
initHero();
initWrap();
initRoad();
initSpeedo();
initGallery();
initEvent();
initStore();
initClosing();
initConsent();
initAnalytics();

// Recalcula posições quando fontes e imagens terminam de carregar
document.fonts?.ready.then(() => ScrollTrigger.refresh());
addEventListener('load', () => ScrollTrigger.refresh());
