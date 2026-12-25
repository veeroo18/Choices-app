import { SKILLS, type AgeSet } from '../content/problems';
import { BADGES, earnedBadges, MAX_LEVEL, skillLevels, weekView, type Player } from '../game/progress';
import { FocusedHeading } from './FocusedHeading';
import { Icon } from './icons';
import { Lens, WeekMarks } from './Lens';
import { useText } from './text';

export function Growth({ age, player, today }: { age: AgeSet; player: Player; today: string }) {
  const { badges, skills, strings } = useText();
  const levels = skillLevels(player.stories);
  const earned = earnedBadges(player, age);
  const { done, stories } = weekView(player, age, today);
  return (
    <div className="page">
      <FocusedHeading>{strings.growthTitle}</FocusedHeading>
      <ul className="skills">
        {SKILLS.map((skill) => {
          const { level, toNext } = levels[skill];
          return (
            <li key={skill} className="panel" data-in>
              <Lens overlap={(level - 1) / (MAX_LEVEL - 1)} />
              <h2>{skills[skill].name}</h2>
              <strong className="small">{strings.level(level)}</strong>
              <span className="small">{toNext ? strings.toNext(toNext) : strings.topLevel}</span>
            </li>
          );
        })}
      </ul>
      <p className="small">{strings.growthNote}</p>
      <section className="panel row">
        <strong>{strings.doneOf(done, stories.length)}</strong>
        <WeekMarks done={done} total={stories.length} />
      </section>
      <section>
        <h2>{strings.badgesTitle}</h2>
        <ul className="badges">
          {BADGES.map((badge) => {
            const got = earned.includes(badge);
            return (
              <li key={badge} data-earned={got}>
                <span className="check">{got && <Icon name="tick" />}</span>
                <span>
                  <strong>{badges[badge].name}</strong>
                  <span className="small">{got ? strings.earned : badges[badge].how}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
