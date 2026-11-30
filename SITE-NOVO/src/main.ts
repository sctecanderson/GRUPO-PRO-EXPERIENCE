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

import { initSmoothScroll, ScrollTrigger } from './lib/motion';
import { initHeader } from './components/header';
import { initHero } from './scenes/hero';
import { initWrap } from './scenes/wrap';
import { initRoad } from './scenes/road';
import { initGallery } from './scenes/gallery';
import { initEvent } from './scenes/event';
import { initStore } from './scenes/store';
import { initClosing } from './scenes/closing';
import { initAnalytics } from './lib/analytics';
import { initConsent } from './lib/consent';

initSmoothScroll();
initHeader();
initHero();
initWrap();
initRoad();
initGallery();
initEvent();
initStore();
initClosing();
initConsent();
initAnalytics();

// Recalcula posições quando fontes e imagens terminam de carregar
document.fonts?.ready.then(() => ScrollTrigger.refresh());
addEventListener('load', () => ScrollTrigger.refresh());
