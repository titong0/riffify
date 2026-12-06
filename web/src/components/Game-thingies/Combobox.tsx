import { useCombobox } from "downshift";
import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { fold, matchRank } from "../../lib/text";
import { t } from "../../i18n";
import type { SongOption } from "../../lib/trpc";

type ComboProps = {
  options: SongOption[];
  /** Songs already guessed today; hidden from the list. */
  excludedIds: ReadonlySet<number>;
  selected: SongOption | null;
  onSelect: (song: SongOption | null) => void;
  disabled?: boolean;
  /** Highlight the first match, so Enter picks it (burst mode). */
  highlightFirst?: boolean;
};

const MAX_VISIBLE = 50;

const Combobox = ({ options, excludedIds, selected, onSelect, disabled, highlightFirst }: ComboProps) => {
  const [inputValue, setInputValue] = useState("");
  const anchorRef = useRef<HTMLDivElement>(null);
  const searchable = useMemo(() => options.map((song) => ({ song, folded: fold(song.title) })), [options]);
  const items = useMemo(() => {
    const query = fold(inputValue.trim());
    const available = searchable.filter(({ song }) => !excludedIds.has(song.id));
    if (!query) return available.slice(0, MAX_VISIBLE).map(({ song }) => song);
    // Titles that start with the query first, then words that do, then the rest (sort is stable, so A-Z within each).
    return available
      .flatMap(({ song, folded }) => {
        const rank = matchRank(folded, query);
        return rank === null ? [] : [{ song, rank }];
      })
      .sort((a, b) => a.rank - b.rank)
      .slice(0, MAX_VISIBLE)
      .map(({ song }) => song);
  }, [searchable, excludedIds, inputValue]);

  const { getLabelProps, getInputProps, getToggleButtonProps, getMenuProps, getItemProps, highlightedIndex, isOpen } =
    useCombobox<SongOption>({
      id: "song-choose",
      items,
      inputValue,
      selectedItem: selected,
      ...(highlightFirst ? { defaultHighlightedIndex: 0 } : {}),
      // With the first match always highlighted, leaving the input (Tab, the
      // keyboard's "done") would pick it. Only Enter or a tap should.
      stateReducer: (state, { type, changes }) =>
        highlightFirst && type === useCombobox.stateChangeTypes.InputBlur
          ? { ...changes, selectedItem: state.selectedItem, inputValue: state.inputValue }
          : changes,
      itemToString: (song) => song?.title ?? "",
      onInputValueChange: ({ inputValue, type }) => {
        setInputValue(inputValue);
        if (type === useCombobox.stateChangeTypes.InputChange) onSelect(null);
      },
      onSelectedItemChange: ({ selectedItem }) => onSelect(selectedItem ?? null),
    });
  const placement = useMenuPlacement(anchorRef, isOpen);

  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm text-center text-muted" {...getLabelProps()}>
        {t.game.soundsLike}
      </label>
      <div className="relative" ref={anchorRef}>
        <div className="flex border shadow-xs bg-surface/40">
          <input
            placeholder={t.game.songPlaceholder}
            className="w-full min-w-0 p-2 bg-transparent placeholder:text-faint"
            enterKeyHint="done"
            autoComplete="off"
            disabled={disabled}
            {...getInputProps()}
          />
          <button aria-label={t.game.toggleMenu} className="px-3" type="button" disabled={disabled} {...getToggleButtonProps()}>
            {isOpen ? <>&#8593;</> : <>&#8595;</>}
          </button>
        </div>
        <ul
          {...getMenuProps()}
          style={{ maxHeight: placement.maxHeight }}
          className={`absolute z-20 w-full p-0 overflow-y-auto overscroll-contain shadow-md bg-menu text-on-menu ${
            placement.up ? "bottom-full mb-1" : "top-full mt-1"
          } ${isOpen ? "" : "hidden"}`}
        >
          {isOpen &&
            items.map((song, index) => (
              <li
                className={`${highlightedIndex === index ? "bg-menu-hi" : ""} ${
                  selected?.id === song.id ? "font-bold" : ""
                } py-2.5 px-3 shadow-xs`}
                key={song.id}
                {...getItemProps({ item: song, index })}
              >
                {song.title}
              </li>
            ))}
          {isOpen && items.length === 0 && <li className="px-3 py-2 text-faint">{t.game.noMatches}</li>}
        </ul>
      </div>
    </div>
  );
};

/** Tallest the menu gets (20rem), and the room below the input under which it opens upward instead. */
const MENU_MAX = 320;
const MENU_MIN_BELOW = 240;
const MENU_MIN = 120;
const EDGE_GAP = 8;

/**
 * Opens the menu where it fits on screen. Phones show the input near the bottom
 * and the virtual keyboard shrinks the visible area (window.visualViewport), so
 * the room is measured against what's actually visible, under the fixed nav bar,
 * and re-measured while the menu is open.
 */
function useMenuPlacement(anchorRef: RefObject<HTMLElement | null>, open: boolean) {
  const [placement, setPlacement] = useState({ up: false, maxHeight: MENU_MAX });

  useLayoutEffect(() => {
    if (!open) return;
    const viewport = window.visualViewport;
    const update = () => {
      const anchor = anchorRef.current?.getBoundingClientRect();
      if (!anchor) return;
      const visibleTop = viewport?.offsetTop ?? 0;
      const visibleBottom = visibleTop + (viewport?.height ?? window.innerHeight);
      const navBottom = document.querySelector(".nav-bar")?.getBoundingClientRect().bottom ?? 0;
      const below = visibleBottom - anchor.bottom - EDGE_GAP;
      const above = anchor.top - Math.max(visibleTop, navBottom) - EDGE_GAP;
      const up = below < MENU_MIN_BELOW && above > below;
      const maxHeight = Math.round(Math.min(MENU_MAX, Math.max(MENU_MIN, up ? above : below)));
      setPlacement((prev) => (prev.up === up && prev.maxHeight === maxHeight ? prev : { up, maxHeight }));
    };
    // When the keyboard opens, keep the input on screen (browsers usually do this already).
    const onViewportResize = () => {
      const anchor = anchorRef.current;
      const rect = anchor?.getBoundingClientRect();
      const visibleTop = viewport?.offsetTop ?? 0;
      const visibleBottom = visibleTop + (viewport?.height ?? window.innerHeight);
      if (anchor && rect && (rect.bottom > visibleBottom || rect.top < visibleTop)) {
        anchor.scrollIntoView({ block: "end" });
      }
      update();
    };
    update();
    viewport?.addEventListener("resize", onViewportResize);
    viewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      viewport?.removeEventListener("resize", onViewportResize);
      viewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update);
    };
  }, [anchorRef, open]);

  return placement;
}

export default Combobox;
