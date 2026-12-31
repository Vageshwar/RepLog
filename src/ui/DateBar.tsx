import { useStore } from '@/db/store';
import { addDays, pretty } from '@/domain/dates';
import { Button, Muted, Row } from './kit';

/** Step back to fill in or fix an earlier day. */
export function DateBar() {
  const { date, today, setDate } = useStore();
  return (
    <Row between>
      <Muted>{pretty(date)}{date === today ? ', today' : ''}</Muted>
      <Row>
        {date < today ? <Button kind="quiet" label="Today" a11y="Back to today" onPress={() => setDate(today)} /> : null}
        <Button kind="quiet" label="‹" a11y="Previous day" onPress={() => setDate(addDays(date, -1))} />
        <Button kind="quiet" label="›" a11y="Next day" disabled={date >= today} onPress={() => setDate(addDays(date, 1))} />
      </Row>
    </Row>
  );
}
