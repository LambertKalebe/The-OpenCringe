import { requestWidgetUpdate } from 'react-native-android-widget';

import { openStore } from '@/store/store';
import { setLanguage } from '@/strings';

import { readWidget, type WidgetData } from './data';
import { StreakWidget, TotalWidget } from './views';

const NAMES = ['Resumo', 'Sequencia'] as const;

async function load(): Promise<WidgetData> {
  try {
    const store = await openStore();
    const settings = await store.loadSettings();
    setLanguage(settings.language);
    return await readWidget(store, settings);
  } catch {
    return { state: 'empty' };
  }
}

const view = (name: string, data: WidgetData) => (name === 'Sequencia' ? <StreakWidget data={data} /> : <TotalWidget data={data} />);

export const renderByName = async (name: string) => view(name, await load());

/** Redesenha os widgets que estiverem na tela inicial. Falhar aqui não pode atrapalhar o app. */
export function syncWidget(): void {
  void (async () => {
    let data: Promise<WidgetData> | null = null;
    for (const widgetName of NAMES) {
      // Só lê o banco se houver algum widget para desenhar.
      await requestWidgetUpdate({ widgetName, renderWidget: async () => view(widgetName, await (data ??= load())) });
    }
  })().catch(() => undefined);
}
