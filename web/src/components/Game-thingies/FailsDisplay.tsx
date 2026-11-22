import type { Attempt } from "../../lib/storage";
import AttemptBox from "../AttemptBox";

const FailsDisplay = ({ attempts, maxAttempts }: { attempts: Attempt[]; maxAttempts: number }) => (
  <div className="flex flex-col items-center gap-2 p-2">
    {Array.from({ length: maxAttempts }, (_, i) => (
      <AttemptBox attempt={attempts[i]} key={i} />
    ))}
  </div>
);

export default FailsDisplay;
