import { CATEGORIES } from "../../holidays";
import { WEEKDAYS } from "./Calendar";
import { CATEGORY_NAMES } from "./format";
import { COLOURS, MODES, type Settings } from "./settings";

const MODE_NAMES = { auto: "Same as device", light: "Light", dark: "Dark" };
const COLOUR_NAMES = { blue: "Ocean blue", green: "Tea green", pink: "Lotus pink", purple: "Purple" };

interface Props {
  settings: Settings;
  save: (change: Partial<Settings>) => void;
}

export function SettingsPage({ settings, save }: Props) {
  return (
    <div className="card settings">
      <label className="choice">
        Holidays you get
        <select
          name="category"
          value={settings.category}
          onChange={(event) => save({ category: CATEGORIES.find((c) => c === event.target.value) })}
        >
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {CATEGORY_NAMES[category].name}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>Colour</legend>
        {COLOURS.map((colour) => (
          <label key={colour}>
            <input type="radio" name="colour" checked={settings.colour === colour} onChange={() => save({ colour })} />
            <i className="swatch" data-colour={colour} />
            {COLOUR_NAMES[colour]}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Light or dark</legend>
        {MODES.map((mode) => (
          <label key={mode}>
            <input type="radio" name="mode" checked={settings.mode === mode} onChange={() => save({ mode })} />
            {MODE_NAMES[mode]}
          </label>
        ))}
      </fieldset>
      <label className="choice">
        Week starts on
        <select name="weekStart" value={settings.weekStart} onChange={(event) => save({ weekStart: Number(event.target.value) })}>
          {WEEKDAYS.map((name, day) => (
            <option key={name} value={day}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label className="alerts">
        <input type="checkbox" checked={settings.alerts} onChange={(event) => save({ alerts: event.target.checked })} />
        <span>
          Alert me when the government announces a holiday
          <small>For example, for bad weather. Checks every 6 hours.</small>
        </span>
      </label>
    </div>
  );
}
