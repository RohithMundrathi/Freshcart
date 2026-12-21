// The freshkart theme. `astryx experimental theme editor` wrote this file once and never changes it again.
// The checked settings live in freshkart.settings.json and the generated freshkart.settings.ts;
// change them with `astryx experimental theme editor set freshkart ...`. Add your own changes below: they win over the settings.
import {defineTheme} from '@astryxdesign/core/theme';
import {freshkartSettings} from './freshkart.settings';

export const freshkartTheme = defineTheme({
  extends: freshkartSettings,
  name: 'freshkart',
});
