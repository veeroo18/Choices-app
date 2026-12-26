import { useMemo, type ReactNode } from 'react';
import { SKILLS, type AgeSet, type Skill } from '../content/problems';
import { storyIn } from '../content/subjects';
import {
  BADGES,
  earnedBadges,
  newThisWeek,
  nextStory,
  skillLevels,
  storyPoints,
  unfinishedStories,
  weekView,
  type Action,
  type Badge,
  type Player,
} from '../game/progress';
import { badgePicture, growthPicture, PICTURE_SIZE, skillIcon } from '../kit/growth';
import { FocusedHeading } from './FocusedHeading';
import { Icon } from './icons';
import { Drawing } from './Picture';
import { useText } from './text';
import { go } from './useRoute';

interface PictureProps {
  age: AgeSet;
  player: Player;
  /** The newest thing settles into the picture. Only right after a story. */
  fresh?: boolean;
  children: ReactNode;
}

/** The picture that gains one thing with each finished story, and what is written below it. */
export function GrowthPicture({ age, player, fresh = false, children }: PictureProps) {
  const { strings } = useText();
  const stories = Math.min(storyPoints(player), PICTURE_SIZE);
  const svg = useMemo(() => growthPicture({ age, stories, fresh: fresh ? 1 : 0 }), [age, stories, fresh]);
  return (
    <section className="g-hero" data-in>
      <Drawing className="g-picture" svg={svg} />
      <div className="g-words">
        <div className="g-line">
          <h2>{strings.growthPicture[age]}</h2>
          <strong className="g-count">{strings.growthCount(stories, PICTURE_SIZE)}</strong>
        </div>
        {children}
      </div>
    </section>
  );
}

/** How far a skill is on its way to the next level, with one part of the bar for each decision. */
export function SkillBar({ skill, player }: { skill: Skill; player: Player }) {
  const { strings } = useText();
  const { level, have, need } = skillLevels(player.stories)[skill];
  if (!need) return <p className="g-small">{strings.topLevel}</p>;
  return (
    <>
      <div className="g-bar" aria-hidden="true">
        {Array.from({ length: need }, (_, i) => (
          <i key={i} className={i < have ? 'on' : undefined} />
        ))}
      </div>
      <p className="g-small">{strings.towardsLevel(have, need, level + 1)}</p>
    </>
  );
}

export function BadgePicture({ badge, earned = true, size }: { badge: Badge; earned?: boolean; size?: number }) {
  return <Drawing className="g-badge" svg={useMemo(() => badgePicture({ badge, earned, size }), [badge, earned, size])} />;
}

interface Props {
  age: AgeSet;
  player: Player;
  today: string;
  dispatch: (action: Action) => void;
}

export function Growth({ age, player, today, dispatch }: Props) {
  const { badges, language, skills, strings } = useText();
  const levels = skillLevels(player.stories);
  const added = newThisWeek(player);
  const earned = earnedBadges(player, age);
  const coming = BADGES.find((badge) => !earned.includes(badge));
  const complete = storyPoints(player) >= PICTURE_SIZE;

  const next = nextStory(player, age, today);
  const shown = next && storyIn(next, language);
  const open = (storyId: string) => {
    dispatch({ type: 'openStory', storyId });
    go('story');
  };

  return (
    <div className="page g-page">
      <div className="g-line">
        <FocusedHeading>{strings.growthTitle}</FocusedHeading>
        <span className="points">
          <Icon name="point" />
          {strings.points(storyPoints(player))}
        </span>
      </div>
      <GrowthPicture age={age} player={player}>
        <p>{complete ? strings.growthFull : strings.growthAdds}</p>
        {added.stories > 0 && (
          <p>
            <span className="g-tag">{strings.newThisWeek(added.stories)}</span>
          </p>
        )}
        {next ? (
          <button onClick={() => open(next.id)}>
            <span>
              <small>{unfinishedStories(player).includes(next.id) ? strings.carryOn : strings.playNext}</small>
              <span lang={shown ? undefined : 'en'}>{(shown ?? next).title}</span>
            </span>
            <Icon name="right" />
          </button>
        ) : (
          <p className="g-soft">
            {weekView(player, age, today).stories.length ? strings.newOnMonday : strings.nothingNew}
          </p>
        )}
      </GrowthPicture>

      <section>
        <h2>{strings.skillsTitle}</h2>
        <ul className="g-skills">
          {SKILLS.map((skill) => (
            <li key={skill}>
              <Drawing className="g-icon" svg={skillIcon(skill)} />
              <div className="g-skill">
                <div className="g-line">
                  <h3>{skills[skill].name}</h3>
                  <strong>
                    {added.skills.includes(skill) && <span className="g-tag">{strings.newLevel}</span>}{' '}
                    {strings.level(levels[skill].level)}
                  </strong>
                </div>
                <p className="g-soft">{skills[skill].question}</p>
                <SkillBar skill={skill} player={player} />
              </div>
            </li>
          ))}
        </ul>
        <p className="g-soft">{strings.growthNote}</p>
      </section>

      <section>
        <h2>{strings.badgesTitle}</h2>
        <ul className="g-badges">
          {earned.map((badge) => (
            <li key={badge}>
              <BadgePicture badge={badge} />
              <div>
                <h3>{badges[badge].name}</h3>
                <p className="g-soft">{badges[badge].how}</p>
              </div>
            </li>
          ))}
          {coming && (
            <li className="g-coming">
              <BadgePicture badge={coming} earned={false} />
              <div>
                <span className="g-small">{strings.nextBadge}</span>
                <h3>{badges[coming].name}</h3>
                <p className="g-soft">{badges[coming].how}</p>
              </div>
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}
