import { useContext, useState } from 'react';
import type { Problem } from '../../src/content/problems';
import { clipsOf, fileOf, readFileName } from './clips';
import { textOf, versionOf, type State } from './rules';
import { Server, type Dispatch } from './server';

/** Files sent at the same time. */
const AT_ONCE = 4;

/** Gives out the texts to record, and takes in the sound files made from them. */
interface Props {
  state: State;
  dispatch: Dispatch;
  /** The approved stories without a recording. */
  list: Problem[];
}

export function Recordings({ state, dispatch, list }: Props) {
  const server = useContext(Server)!;
  const [busy, setBusy] = useState('');
  const [notes, setNotes] = useState<string[]>([]);

  const lines = list.flatMap((s) =>
    clipsOf(textOf(state, s)).map((c) => ({ file: fileOf(s, versionOf(state, s.id), c.id), text: c.text })),
  );
  const save = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(lines, null, 2)], { type: 'application/json' }));
    link.download = 'texts-to-record.json';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const send = async (files: File[]) => {
    const problems: string[] = [];
    const queue = [...files];
    const next = async () => {
      for (let file = queue.shift(); file; file = queue.shift()) {
        setBusy(`${files.length - queue.length} of ${files.length} files`);
        const to = readFileName(file.name);
        if (!to) {
          problems.push(`“${file.name}” does not have a name from the list.`);
          continue;
        }
        try {
          await server.upload(to.storyId, to.version, to.clip, file);
        } catch (e) {
          problems.push(`“${file.name}”: ${(e as Error).message}`);
        }
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, next));
    try {
      const there = await server.uploads();
      const complete: string[] = [];
      for (const story of state.stories) {
        const version = versionOf(state, story.id);
        const have = there.filter((u) => u.story === story.id && u.version === version).map((u) => u.clip);
        if (!have.length) continue;
        const missing = clipsOf(textOf(state, story)).filter((c) => !have.includes(c.id));
        // A second recording can be only the parts that were wrong.
        if (!missing.length || state.recordings[story.id]?.version === version) complete.push(story.id);
        else problems.push(`“${textOf(state, story).title}” still needs ${missing.length} files.`);
      }
      if (complete.length) await dispatch({ type: 'record', storyIds: complete });
    } catch (e) {
      problems.push((e as Error).message);
    }
    setNotes(problems);
    setBusy('');
  };

  return (
    <section className="settings recordings">
      <h2>Recordings</h2>
      {lines.length > 0 ? (
        <>
          <p>
            {lines.length.toLocaleString('en-IN')} short texts to record. Save the list, make one MP3 for each line with
            the voice you choose, and give each file the name from the list.
          </p>
          <button className="outline" onClick={save}>
            Save the list of texts
          </button>
        </>
      ) : (
        <p>No approved story is waiting for a recording.</p>
      )}
      <label htmlFor="recordings">Add the MP3 files</label>
      <input
        id="recordings"
        type="file"
        accept=".mp3,audio/mpeg"
        multiple
        disabled={Boolean(busy)}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          if (files.length) send(files);
        }}
      />
      {busy && <p role="status">Sending {busy}</p>}
      {notes.length > 0 && (
        <ul role="alert">
          {notes.slice(0, 10).map((n) => (
            <li key={n}>{n}</li>
          ))}
          {notes.length > 10 && <li>And {notes.length - 10} more.</li>}
        </ul>
      )}
      <p className="note">If a part sounds wrong, record only that part again and add it under the same file name.</p>
    </section>
  );
}
