import { AiOutlineLoading } from "react-icons/ai";
import { BsFillPlayFill } from "react-icons/bs";
import { MdPause } from "react-icons/md";
import { useClipPlayer, volumeIsSettable } from "../../game/useClipPlayer";
import { t } from "../../i18n";
import PlaytimeBar from "./PlaytimeBar";
import { VolumeSlider } from "./VolumeSlider";

type PlayerProps = {
  src: string;
  clipSeconds: readonly number[];
  unlockedSeconds: number;
};

const Player = ({ src, clipSeconds, unlockedSeconds }: PlayerProps) => {
  const player = useClipPlayer(src, unlockedSeconds);
  return (
    <div className="grid items-center w-full grid-cols-10 grid-rows-2 px-2 justify-items-center">
      <PlaytimeBar clipSeconds={clipSeconds} unlockedSeconds={unlockedSeconds} position={player.position} />
      {!player.loading ? (
        <button className="w-6 h-6" onClick={player.toggle} aria-label={player.playing ? t.game.pause : t.game.play}>
          {player.playing ? <MdPause size={30} /> : <BsFillPlayFill size={25} />}
        </button>
      ) : (
        <span className="w-12 h-12 p-2 border-2" aria-label={t.game.loadingAudio}>
          <AiOutlineLoading size={30} className="animate-spin" />
        </span>
      )}
      {volumeIsSettable && <VolumeSlider volume={player.volume} setVolume={player.setVolume} />}
    </div>
  );
};

export default Player;
