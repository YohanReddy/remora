import { Composition, Still } from "remotion";
import { Cover } from "./Cover";
import { Launch, LAUNCH_FRAMES } from "./Launch";

export const Root = () => (
  <>
    <Composition id="Launch" component={Launch} durationInFrames={LAUNCH_FRAMES} fps={60} width={1920} height={1080} />
    {/* 9:16 for Reels, Shorts, TikTok and Stories: the same scenes with their vertical layouts. */}
    <Composition id="LaunchVertical" component={Launch} durationInFrames={LAUNCH_FRAMES} fps={60} width={1080} height={1920} />
    {/* Instagram Reel cover: render with `npm run cover`. */}
    <Still id="ReelCover" component={Cover} width={1080} height={1920} />
  </>
);
