import * as Slider from "@radix-ui/react-slider";
import { HiOutlineSpeakerWave } from "react-icons/hi2";
import { t } from "../../i18n";


type VolumeSliderProps = { volume: number; setVolume: (volume: number) => void };

export function VolumeSlider({ volume, setVolume }: VolumeSliderProps) {
  return (
    <>
      <HiOutlineSpeakerWave className="col-start-1" size={20} />
      <Slider.Root
        className="flex items-center justify-center w-32 h-1 col-start-3"
        onValueChange={([value]) => value !== undefined && setVolume(value)}
        min={0}
        max={1}
        step={0.05}
        value={[volume]}
        aria-label={t.game.volume}
      >
        <Slider.Track className="relative flex items-center w-full h-1 bg-faint/40">
          <Slider.Range className="absolute h-full bg-accent" />
          <Slider.Thumb className="block w-3 h-3 rounded-full outline-hidden bg-ink focus:ring-2 focus:ring-accent" />
        </Slider.Track>
      </Slider.Root>
    </>
  );
}
