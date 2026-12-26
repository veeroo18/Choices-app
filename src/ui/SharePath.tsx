import type { AgeSet } from '../content/problems';
import { storyById, storyIn } from '../content/subjects';
import { needsParent, unfinishedStories, type Player } from '../game/progress';
import { tellButton } from '../sharing/companies';
import { useText } from './text';

/** A summary that the player reads first and then sends to someone, from their own phone. */
export function SharePath({ age, player }: { age: AgeSet; player: Player }) {
  const { byAge, strings, language } = useText();
  const title = (id: string) => {
    const story = storyById(id);
    return story && (storyIn(story, language) ?? story).title;
  };
  const swipesIn = (id: string) => (player.session?.storyId === id ? player.session : player.paused[id]).swipes.length;
  const lines = [
    ...Object.keys(player.stories).map((id) => title(id) && strings.pathFinished(title(id)!)),
    ...unfinishedStories(player)
      .filter((id) => !(id in player.stories))
      .map((id) => title(id) && strings.pathStopped(title(id)!, swipesIn(id))),
  ].filter(Boolean);
  const summary = [`${player.name} (${byAge[age].label})`, ...(lines.length ? lines : [strings.pathEmpty])].join('\n');

  const send = () => {
    tellButton('share_path');
    // Closing the list of apps without picking one is not a fault.
    if (navigator.share) navigator.share({ text: summary }).catch(() => {});
    else open(`https://wa.me/?text=${encodeURIComponent(summary)}`, '_blank', 'noopener');
  };
  return (
    <section className="stack-small">
      <h2>{strings.pathShareTitle}</h2>
      <p className="small">{needsParent(age) ? strings.pathShareChild : strings.pathShareNote}</p>
      <p className="panel path-summary">{summary}</p>
      <button className="outline" onClick={send}>
        {strings.pathShareTitle}
      </button>
    </section>
  );
}
