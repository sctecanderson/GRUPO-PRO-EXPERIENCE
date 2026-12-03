import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/inter/index.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/notfound.css';
import './styles/theme.css';
import './styles/a11y.css';
import { initAttribution } from './lib/attribution';
import { waLink } from './content/site';

// Origem do visitante também na 404: o link fixo do HTML (fallback sem JavaScript) ganha a referência de rastreamento.
initAttribution();
const wa = document.querySelector<HTMLAnchorElement>('a[data-wa]');
if (wa) wa.href = waLink(); // mesma mensagem padrão do link fixo
