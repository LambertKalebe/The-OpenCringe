import { registerWidgetTaskHandler } from 'react-native-android-widget';

import { renderByName } from './sync';

/** O Android chama isto sem abrir o app: ao pôr o widget na tela, mudar o tamanho ou religar o celular. */
registerWidgetTaskHandler(async ({ widgetAction, widgetInfo, renderWidget }) => {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
  renderWidget(await renderByName(widgetInfo.widgetName));
});
