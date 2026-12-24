// Decides what the popup shows, from saved offers and settings.
import { catchLine, combine } from './fineprint.js';

export function arrange(offers, settings, aiAnswers = {}, now = Date.now()) {
  const shown = offers
    .filter((o) => o.stores.some((s) => settings.stores.includes(s)))
    .filter((o) => !(o.endsAt && o.endsAt <= now))
    .map((o) => {
      const print = combine(o.print, aiAnswers[o.id]);
      return { ...o, print, catch: catchLine(print), startsAt: o.startsAt && o.startsAt > now ? o.startsAt : null };
    });
  const ends = (o) => o.endsAt ?? (o.endDay ? Date.parse(`${o.endDay}T23:59:59Z`) : Infinity);
  // Free and clear first, then whatever runs out soonest.
  const order = (a, b) => Boolean(a.catch) - Boolean(b.catch) || ends(a) - ends(b) || (b.worth ?? 0) - (a.worth ?? 0);
  return {
    games: shown.filter((o) => !o.startsAt && o.print.kind === 'game' && !o.beta).sort(order),
    addons: settings.addons ? shown.filter((o) => !o.startsAt && (o.print.kind !== 'game' || o.beta)).sort(order) : [],
    next: shown.filter((o) => o.startsAt).sort((a, b) => a.startsAt - b.startsAt),
  };
}
