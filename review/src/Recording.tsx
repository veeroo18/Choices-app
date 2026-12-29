import { useContext, useEffect, useRef, useState } from 'react';
import type { Problem } from '../../src/content/problems';
import { Icon } from '../../src/ui/icons';
import { clipName, clipsOf } from './clips';
import type { State } from './rules';
import { Server, type Dispatch } from './server';

/** Plays the files on the server. In the click-through version the voice of this device stands in for them. */
export function Recording(props: { story: Problem; state: State; status: 'listen' | 'ready'; dispatch: Dispatch }) {
  const { story, state, status, dispatch } = props;
  const [playing, setPlaying] = useState<string | null>(null);
  const [heard, setHeard] = useState<string[]>([]);
  const run = useRef(0);
  const audio = useRef<HTMLAudioElement>(null);
  const server = useContext(Server);
  const clips = clipsOf(story);
  const recording = state.recordings[story.id];
  const stop = () => {
    run.current++;
    audio.current?.pause();
    window.speechSynthesis?.cancel();
    setPlaying(null);
  };
  useEffect(() => stop, []);
  const play = (ids: string[]) => {
    stop();
    const mine = run.current;
    const [id, ...rest] = ids;
    if (!id) return;
    const done = () => {
      if (run.current !== mine) return;
      setHeard((h) => (h.includes(id) ? h : [...h, id]));
      play(rest);
    };
    setPlaying(id);
    if (server) {
      const player = audio.current!;
      player.src = server.clipUrl(story.id, id, recording.at);
      player.onended = done;
      player.play().catch(() => run.current === mine && stop());
      return;
    }
    const speech = new SpeechSynthesisUtterance(clips.find((c) => c.id === id)!.text);
    speech.lang = 'en-IN';
    speech.onend = done;
    window.speechSynthesis?.speak(speech);
  };
  const left = server ? clips.length - heard.length : 0;
  return (
    <div className="panel">
      <h2>Recording</h2>
      {!server && <p className="note">Example: your device’s own voice stands in for the recording.</p>}
      <audio ref={audio} />
      <div className="row">
        <button className="outline" onClick={() => (playing ? stop() : play(clips.map((c) => c.id)))}>
          <Icon name={playing ? 'close' : 'speak'} />
          {playing ? 'Stop' : 'Play all'}
        </button>
      </div>
      <div className="clips">
        {clips.map(({ id }) => (
          <button key={id} aria-pressed={playing === id} onClick={() => (playing === id ? stop() : play([id]))}>
            {clipName(id)}
          </button>
        ))}
      </div>
      {status === 'listen' ? (
        <>
          <button
            className="main"
            disabled={left > 0}
            onClick={() => dispatch({ type: 'heard', storyId: story.id, recordedAt: recording.at })}
          >
            I listened to all of it, it’s good
          </button>
          {left > 0 && <p className="note">{left} parts to listen to first.</p>}
        </>
      ) : (
        <p>Accepted by {state.people.find((p) => p.id === recording.heardBy)?.name}.</p>
      )}
    </div>
  );
}
