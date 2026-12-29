import * as Clipboard from 'expo-clipboard';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Share as NativeShare, View } from 'react-native';

import { askAi } from '@/ai/client';
import { loadKey } from '@/ai/key';
import { ONLINE } from '@/ai/online';
import { createMask } from '@/core/ai/privacy';
import { AI_TASKS, buildDigest, portablePrompt, systemPrompt, taskPrompt, userPrompt, type AiTask } from '@/core/ai/prompt';
import { AiError, cleanBaseUrl, providerOf, type ChatTurn } from '@/core/ai/providers';
import type { Insights } from '@/core/insights';
import type { Metrics } from '@/core/types';
import { useStore, type LoadedAnalysis } from '@/store/provider';
import type { Report } from '@/store/types';
import { useMetrics } from '@/store/use-analysis';
import { getLanguage, t } from '@/strings';
import { formatLocalDate } from '@/strings/format';
import { AnalysisGate } from '@/ui/analysis-gate';
import { Button, Chip, Field, IconButton, LinkRow, Panel, Radio, ToggleRow } from '@/ui/controls';
import { Dialog } from '@/ui/dialog';
import { periodFromParams, periodText } from '@/ui/panel/helpers';
import { RichText } from '@/ui/rich-text';
import { Loading, Message, Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { useColors } from '@/ui/theme';

type Params = { id: string; from?: string; to?: string };

export default function AiScreen() {
  const { id, from, to } = useLocalSearchParams<Params>();
  return <AnalysisGate id={id} title={t.ai.title}>{(analysis) => <Gate {...analysis} from={from} to={to} />}</AnalysisGate>;
}

function Gate({ from, to, ...analysis }: LoadedAnalysis & Omit<Params, 'id'>) {
  const period = periodFromParams({ from, to });
  const { metrics, insights, error } = useMetrics(analysis.dataset, period);
  if (error) return <Screen title={t.ai.title}><Message title={t.common.genericError} body={t.common.computeError} /></Screen>;
  if (!metrics || !insights) return <Screen title={t.ai.title}><Loading label={t.common.computing} hint={t.common.computingHint} /></Screen>;
  if (metrics.total === 0) return <Screen title={t.ai.title}><Message title={t.period.emptyTitle} body={t.period.emptyBody} /></Screen>;
  return <Assistant {...analysis} metrics={metrics} insights={insights} period={period ? periodText(period) : null} />;
}

/** O pedido conferido na tela. O envio usa estes mesmos textos, sem montar nada de novo. */
interface Request { task: AiTask; question: string; system: string; user: string; whole: string }
interface Answer { question: string; text: string; cut: boolean }

function Assistant({ summary, dataset, metrics, insights, period }: LoadedAnalysis & { metrics: Metrics; insights: Insights; period: string | null }) {
  const router = useRouter();
  const { settings: { ai }, updateSettings, reports, saveReport, removeReport } = useStore();
  const [mode, setMode] = useState<'copy' | 'key'>('copy');
  const [task, setTask] = useState<AiTask>('overview');
  const [question, setQuestion] = useState('');
  const [excerpts, setExcerpts] = useState(false);
  const [sample, setSample] = useState(false);
  const [request, setRequest] = useState<Request | null>(null);
  const [key, setKey] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [followUp, setFollowUp] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; bad: boolean } | null>(null);
  const [saved, setSaved] = useState<Report[]>([]);
  const [removing, setRemoving] = useState<Report | null>(null);
  const abort = useRef<AbortController | null>(null);

  const refresh = useCallback(() => { reports(summary.id).then(setSaved, () => undefined); }, [reports, summary.id]);
  useEffect(refresh, [refresh]);
  useEffect(() => () => abort.current?.abort(), []);
  // Volta da tela de configuração com a chave nova.
  useFocusEffect(useCallback(() => {
    let alive = true;
    if (ONLINE) loadKey(ai.provider).then((found) => { if (alive) setKey(found); });
    return () => { alive = false; };
  }, [ai.provider]));

  const service = providerOf(ai.provider);
  const model = ai.models[ai.provider] ?? service.defaultModel;
  const ready = model !== '' && (ai.provider === 'custom' ? cleanBaseUrl(ai.baseUrl) !== null : key !== '');
  const where = service.name || cleanBaseUrl(ai.baseUrl)?.replace('https://', '') || t.ai.customProvider;
  const excerptCount = insights.textFlags.reduce((sum, f) => sum + Math.min(8, f.excerpts.length), 0);
  const { range } = metrics;
  const sampleCount = range ? dataset.sample.filter((l) => l.ts >= range.from && l.ts <= range.to).length : 0;

  /** Qualquer mudança no pedido exige conferir de novo. */
  const change = (apply: () => void) => {
    apply();
    setRequest(null);
    setAnswers([]);
    setTurns([]);
    setNotice(null);
  };

  const preview = () => {
    const mask = createMask(dataset.participants, ai.hideNames, t.ai.person);
    const digest = buildDigest(dataset, metrics, insights, { mask, excerpts, sample });
    const asked = task === 'ask' ? mask.text(question) : '';
    const language = getLanguage();
    setRequest({
      task, question: task === 'ask' ? question.trim() : '', system: systemPrompt(language, ai.tone), user: userPrompt(digest, task, asked),
      whole: portablePrompt(language, ai.tone, digest, task, asked),
    });
    setNotice(null);
  };

  const send = async (next: ChatTurn[], asked: AiTask, shown: string) => {
    if (!request) return;
    const control = new AbortController();
    abort.current = control;
    setBusy(true);
    setNotice(null);
    try {
      const reply = await askAi({ provider: ai.provider, model, baseUrl: ai.baseUrl, key }, request.system, next, control.signal);
      setTurns([...next, { role: 'assistant', content: reply.text }]);
      setAnswers((old) => [...old, { question: shown, text: reply.text, cut: reply.cut }]);
      setFollowUp('');
      try {
        await saveReport({ analysisId: summary.id, createdAt: Date.now(), task: asked, question: shown, model: reply.model || model, text: reply.text });
        refresh();
      } catch {
        setNotice({ text: t.ai.notSaved, bad: true });
      }
    } catch (e) {
      const code = e instanceof AiError ? e.code : 'server';
      setNotice({ text: t.ai.errors[code], bad: true });
    }
    setBusy(false);
  };

  const askMore = () => {
    const mask = createMask(dataset.participants, ai.hideNames, t.ai.person);
    void send([...turns, { role: 'user', content: taskPrompt('ask', mask.text(followUp)) }], 'ask', followUp.trim());
  };

  const copy = async (text: string, done: string) => {
    const ok = await Clipboard.setStringAsync(text).catch(() => false);
    setNotice(ok ? { text: done, bad: false } : { text: t.common.genericError, bad: true });
  };

  return (
    <Screen title={t.ai.title} actions={ONLINE ? <IconButton icon="settings" label={t.ai.settings} onPress={() => router.push('/ai-settings')} /> : null}>
      <AppText variant="small" tone="muted">{t.ai.off}{period ? ` ${t.period.label}: ${period}.` : ''}</AppText>

      <Panel style={{ gap: 6 }}>
        <AppText variant="heading">{t.ai.howTitle}</AppText>
        <Radio label={t.ai.modeCopy} hint={t.ai.modeCopyHint} selected={mode === 'copy'} onPress={() => setMode('copy')} />
        {ONLINE ? (
          <Radio label={t.ai.modeKey} hint={t.ai.modeKeyHint} selected={mode === 'key'} onPress={() => setMode('key')} />
        ) : <AppText variant="small" tone="muted">{t.ai.offline}</AppText>}
        {mode === 'key' && !ready ? <Button kind="secondary" icon="settings" label={t.ai.settings} onPress={() => router.push('/ai-settings')} /> : null}
      </Panel>

      <Panel style={{ gap: 8 }}>
        <AppText variant="heading">{t.ai.taskTitle}</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 6 }}>
          {AI_TASKS.map((k) => <Chip key={k} label={t.ai.tasks[k]} selected={k === task} onPress={() => change(() => setTask(k))} />)}
        </View>
        {task === 'ask' ? (
          <Field label={t.ai.question} placeholder={t.ai.questionPlaceholder} value={question} onChangeText={(v) => change(() => setQuestion(v))} multiline maxLength={500} />
        ) : null}
      </Panel>

      <Panel style={{ gap: 6 }}>
        <AppText variant="heading">{t.ai.contentTitle}</AppText>
        <AppText variant="small" tone="muted">{t.ai.contentBase}</AppText>
        <ToggleRow
          label={t.ai.hideNames} hint={t.ai.hideNamesHint} value={ai.hideNames}
          onChange={(hideNames) => change(() => { updateSettings({ ai: { ...ai, hideNames } }).catch(() => setNotice({ text: t.common.saveError, bad: true })); })}
        />
        {excerptCount ? <ToggleRow label={t.ai.excerpts(excerptCount)} hint={t.ai.excerptsHint} value={excerpts} onChange={(v) => change(() => setExcerpts(v))} /> : null}
        {sampleCount ? (
          <ToggleRow label={t.ai.sample(sampleCount)} hint={t.ai.sampleHint} value={sample} onChange={(v) => change(() => setSample(v))} />
        ) : <AppText variant="small" tone="muted">{t.ai.noSample}</AppText>}
      </Panel>

      {request ? (
        <Panel>
          <View>
            <AppText variant="heading">{t.ai.previewTitle}</AppText>
            <AppText variant="small" tone="muted">{t.ai.previewSize(request.whole.length)}</AppText>
          </View>
          <Preview text={request.whole} />
          {answers.length || busy ? null : mode === 'key' ? (
            <Button icon="spark" label={t.ai.sendTo(where)} disabled={!ready} onPress={() => { void send([{ role: 'user', content: request.user }], request.task, request.question); }} />
          ) : (
            <>
              <Button icon="copy" label={t.ai.copy} onPress={() => { void copy(request.whole, t.ai.copied); }} />
              <Button kind="secondary" icon="share" label={t.ai.shareTo} onPress={() => { NativeShare.share({ message: request.whole }).catch(() => setNotice({ text: t.share.failed, bad: true })); }} />
              <AppText variant="small" tone="muted">{t.ai.copyNotice}</AppText>
            </>
          )}
        </Panel>
      ) : <Button icon="search" label={t.ai.preview} onPress={preview} disabled={task === 'ask' && !question.trim()} />}

      {answers.map((a, i) => (
        <Panel key={i}>
          <AppText variant="small" tone="accentText" style={{ fontWeight: '700' }}>{a.question || t.ai.answer}</AppText>
          <RichText text={a.text} />
          {a.cut ? <AppText variant="small" tone="danger">{t.ai.cut}</AppText> : null}
          <AppText variant="small" tone="muted">{t.ai.disclaimer}</AppText>
          <Button kind="plain" icon="copy" label={t.ai.copyAnswer} onPress={() => { void copy(a.text, t.ai.answerCopied); }} />
        </Panel>
      ))}

      {busy ? (
        <Panel>
          <Loading label={t.ai.sending} hint={t.ai.sendingHint} />
          <Button kind="secondary" icon="close" label={t.ai.stop} onPress={() => abort.current?.abort()} />
        </Panel>
      ) : null}
      {notice ? <AppText tone={notice.bad ? 'danger' : 'second'} accessibilityLiveRegion="polite">{notice.text}</AppText> : null}

      {answers.length && !busy ? (
        <Panel>
          <Field label={t.ai.followUp} value={followUp} onChangeText={setFollowUp} multiline maxLength={500} />
          <AppText variant="small" tone="muted">{t.ai.followUpNotice}</AppText>
          <Button icon="spark" label={t.ai.ask} onPress={askMore} disabled={!followUp.trim() || !ready} />
        </Panel>
      ) : null}

      {saved.length ? (
        <Panel style={{ gap: 4 }}>
          <AppText variant="heading">{t.ai.saved}</AppText>
          {saved.map((r) => <SavedReport key={r.id} stale={r.createdAt < summary.updatedAt} report={r} onRemove={() => setRemoving(r)} onCopy={() => { void copy(r.text, t.ai.answerCopied); }} />)}
        </Panel>
      ) : null}
      {removing ? (
        <Dialog
          danger title={t.ai.removeReportTitle} body={t.ai.removeReportBody} confirm={t.ai.removeReport} onClose={() => setRemoving(null)}
          onConfirm={() => {
            setRemoving(null);
            removeReport(removing.id).then(refresh, () => setNotice({ text: t.common.storageError, bad: true }));
          }}
        />
      ) : null}
    </Screen>
  );
}

/** O texto inteiro, em pedaços: um Text só com dezenas de milhares de letras trava o Android. */
function Preview({ text }: { text: string }) {
  const colors = useColors();
  const lines = text.split('\n');
  const blocks: string[] = [];
  for (let i = 0; i < lines.length; i += 25) blocks.push(lines.slice(i, i + 25).join('\n'));
  return (
    <ScrollView nestedScrollEnabled style={{ maxHeight: 300, borderRadius: 14, backgroundColor: colors.background }} contentContainerStyle={{ padding: 12 }}>
      {blocks.map((block, i) => <AppText key={i} variant="tiny">{block}</AppText>)}
    </ScrollView>
  );
}

function SavedReport({ report, stale, onRemove, onCopy }: { report: Report; /** Feita com uma versão anterior da conversa. */ stale: boolean; onRemove(): void; onCopy(): void }) {
  const [open, setOpen] = useState(false);
  const title = report.question || t.ai.tasks[report.task] || t.ai.answer;
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ minHeight: 56, justifyContent: 'center' }}>
        <AppText variant="strong" numberOfLines={2}>{title}</AppText>
        <AppText variant="small" tone="muted">{formatLocalDate(report.createdAt)} · {report.model}</AppText>
        {stale ? <AppText variant="small" tone="accentText">{t.ai.staleReport}</AppText> : null}
      </Pressable>
      {open ? (
        <View style={{ gap: 8, paddingBottom: 12 }}>
          <RichText text={report.text} />
          <AppText variant="small" tone="muted">{t.ai.disclaimer}</AppText>
          <LinkRow icon="copy" label={t.ai.copyAnswer} onPress={onCopy} />
          <LinkRow icon="trash" label={t.ai.removeReport} onPress={onRemove} />
        </View>
      ) : null}
    </View>
  );
}
