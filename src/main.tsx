import { render } from 'preact';
import '@fontsource-variable/instrument-sans/standard.css';
import './styles.css';
import { App } from './app';

render(<App />, document.getElementById('app')!);
