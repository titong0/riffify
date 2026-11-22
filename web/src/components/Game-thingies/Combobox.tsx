import { useCombobox } from "downshift";
import { useMemo, useState } from "react";
import { fold } from "../../lib/text";
import { t } from "../../i18n";
import type { SongOption } from "../../lib/trpc";

type ComboProps = {
  options: SongOption[];
  /** Songs already guessed today; hidden from the list. */
  excludedIds: ReadonlySet<number>;
  selected: SongOption | null;
  onSelect: (song: SongOption | null) => void;
  disabled?: boolean;
};

const MAX_VISIBLE = 50;

const Combobox = ({ options, excludedIds, selected, onSelect, disabled }: ComboProps) => {
  const [inputValue, setInputValue] = useState("");
  const searchable = useMemo(() => options.map((song) => ({ song, folded: fold(song.title) })), [options]);
  const items = useMemo(() => {
    const query = fold(inputValue.trim());
    return searchable
      .filter(({ song, folded }) => !excludedIds.has(song.id) && (!query || folded.includes(query)))
      .slice(0, MAX_VISIBLE)
      .map(({ song }) => song);
  }, [searchable, excludedIds, inputValue]);

  const { getLabelProps, getInputProps, getToggleButtonProps, getMenuProps, getItemProps, highlightedIndex, isOpen } =
    useCombobox<SongOption>({
      id: "song-choose",
      items,
      inputValue,
      selectedItem: selected,
      itemToString: (song) => song?.title ?? "",
      onInputValueChange: ({ inputValue, type }) => {
        setInputValue(inputValue);
        if (type === useCombobox.stateChangeTypes.InputChange) onSelect(null);
      },
      onSelectedItemChange: ({ selectedItem }) => onSelect(selectedItem ?? null),
    });

  return (
    <div className="relative mb-4">
      <div className="flex flex-col gap-1">
        <label className="mb-1 text-center" {...getLabelProps()}>
          {t.game.soundsLike}
        </label>
        <div className="flex shadow-xs bg-transparent border gap-0.5">
          <input
            placeholder={t.game.songPlaceholder}
            className="w-full p-1.5 bg-transparent placeholder:text-faint"
            disabled={disabled}
            {...getInputProps()}
          />
          <button aria-label={t.game.toggleMenu} className="px-2" type="button" disabled={disabled} {...getToggleButtonProps()}>
            {isOpen ? <>&#8593;</> : <>&#8595;</>}
          </button>
        </div>
      </div>
      <ul {...getMenuProps()} className="absolute z-50 w-full p-0 overflow-y-auto shadow-md bg-menu text-on-menu max-h-80">
        {isOpen &&
          items.map((song, index) => (
            <li
              className={`${highlightedIndex === index ? "bg-menu-hi" : ""} ${
                selected?.id === song.id ? "font-bold" : ""
              } py-2 px-3 shadow-xs`}
              key={song.id}
              {...getItemProps({ item: song, index })}
            >
              {song.title}
            </li>
          ))}
        {isOpen && items.length === 0 && <li className="px-3 py-2 text-faint">{t.game.noMatches}</li>}
      </ul>
    </div>
  );
};

export default Combobox;
