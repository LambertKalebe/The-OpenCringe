import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { Insights } from '@/core/insights';
import { buildQuiz, type Question } from '@/core/quiz';
import type { Metrics } from '@/core/types';
import type { LoadedAnalysis } from '@/store/provider';
import { useMetrics } from '@/store/use-analysis';
import { t } from '@/strings';
import { AnalysisGate } from '@/ui/analysis-gate';
import { Button, Dot } from '@/ui/controls';
import { Icon } from '@/ui/icons';
import { Mascot } from '@/ui/mascot';
import { periodFromParams, personRows, type PersonRow } from '@/ui/panel/helpers';
import { Loading, Message, Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { useColors } from '@/ui/theme';

type Params = { id: string; from?: string; to?: string };
const MINIMUM = 3;

export default function QuizScreen() {
  const { id, from, to } = useLocalSearchParams<Params>();
  return <AnalysisGate id={id} title={t.quiz.title}>{(analysis) => <Quiz {...analysis} from={from} to={to} />}</AnalysisGate>;
}

function Quiz({ dataset, from, to }: LoadedAnalysis & Omit<Params, 'id'>) {
  const colors = useColors();
  const { metrics, insights, error } = useMetrics(dataset, periodFromParams({ from, to }));
  if (error) return <Screen title={t.quiz.title}><Message title={t.common.genericError} body={t.common.computeError} /></Screen>;
  if (!metrics || !insights) return <Screen title={t.quiz.title}><Loading label={t.common.computing} hint={t.common.computingHint} /></Screen>;
  return <Game metrics={metrics} insights={insights} rows={personRows(dataset, metrics, colors)} />;
}

function questionText(q: Question): string {
  if (q.type === 'who') return t.quiz.who[q.key];
  if (q.type === 'number') return t.quiz.number[q.key];
  return q.type === 'word' ? t.quiz.word(q.term) : t.quiz.emoji(q.term);
}

function Game({ metrics, insights, rows }: { metrics: Metrics; insights: Insights; rows: PersonRow[] }) {
  const colors = useColors();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [right, setRight] = useState(0);

  const start = () => {
    setQuestions(buildQuiz(metrics, insights, Date.now()));
    setIndex(0);
    setChosen(null);
    setRight(0);
  };

  if (metrics.total === 0 || buildQuiz(metrics, insights, 1).length < MINIMUM) return <Screen title={t.quiz.title}><Message title={t.quiz.title} body={t.quiz.tooShort} /></Screen>;
  if (!questions.length) return <Screen title={t.quiz.title}><Message title={t.quiz.title} body={t.quiz.intro} action={t.quiz.start} onAction={start} /></Screen>;
  if (index >= questions.length) {
    return (
      <Screen title={t.quiz.title} footer={<Button label={t.quiz.again} onPress={start} />}>
        <View style={{ flex: 1, justifyContent: 'center', gap: 12 }}>
          <Mascot size={104} />
          <AppText variant="hero">{t.quiz.score(right, questions.length)}</AppText>
          <AppText variant="title">{t.quiz.verdict(right / questions.length)}</AppText>
        </View>
      </Screen>
    );
  }

  const q = questions[index];
  const label = (option: number) => (q.type === 'number' ? t.quiz.unit(q.key, option) : rows[option].name);
  const answer = (i: number) => {
    if (chosen !== null) return;
    setChosen(i);
    if (i === q.answer) setRight(right + 1);
  };
  const last = index === questions.length - 1;

  return (
    <Screen
      title={t.quiz.title}
      footer={chosen === null ? undefined : (
        <>
          <AppText variant="heading" tone={chosen === q.answer ? 'second' : 'danger'} accessibilityLiveRegion="polite">
            {chosen === q.answer ? t.quiz.right : t.quiz.wrong(label(q.options[q.answer]))}
          </AppText>
          <Button label={last ? t.quiz.finish : t.quiz.next} onPress={() => { setIndex(index + 1); setChosen(null); }} />
        </>
      )}
    >
      <AppText variant="small" tone="muted">{t.quiz.progress(index + 1, questions.length)}</AppText>
      <AppText variant="big" accessibilityRole="header" style={{ marginBottom: 10 }}>{questionText(q)}</AppText>
      {q.options.map((option, i) => {
        const good = chosen !== null && i === q.answer;
        const bad = chosen === i && i !== q.answer;
        return (
          <Pressable
            key={option} accessibilityRole="button" disabled={chosen !== null} onPress={() => answer(i)}
            accessibilityState={{ disabled: chosen !== null, selected: chosen === i }}
            style={({ pressed }) => ({
              minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 20, borderBottomLeftRadius: 5, opacity: pressed ? 0.65 : 1,
              backgroundColor: colors.surface, borderWidth: 2, borderColor: good ? colors.second : bad ? colors.danger : 'transparent',
            })}
          >
            {q.type === 'number' ? null : <Dot color={rows[option].color} />}
            <AppText variant="strong" style={{ flex: 1 }}>{label(option)}</AppText>
            {good || bad ? <Icon name={good ? 'check' : 'close'} color={good ? colors.second : colors.danger} /> : null}
          </Pressable>
        );
      })}
    </Screen>
  );
}
